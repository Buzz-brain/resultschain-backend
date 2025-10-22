const Computation = require('../models/Computation');
const OgrRecord = require('../models/OgrRecord');
const crypto = require('crypto');
const { computeResults } = require('../utils/gpaEngine');

// Placeholder for computation logic
exports.computeResults = async (req, res) => {
  try {
    const { ogrIds, engineVersion } = req.body;
    if (!ogrIds || !Array.isArray(ogrIds) || ogrIds.length === 0) {
      return res.status(400).json({ message: 'ogrIds required' });
    }
    // Fetch OGRs and aggregate student/course data
    // Accept OGRs that are at least HOD-signed or fully finalized
    const ACCEPTABLE_STATUSES = ['hod_signed', 'finalized', 'final_approved'];
    const ogrs = await OgrRecord.find({ _id: { $in: ogrIds }, status: { $in: ACCEPTABLE_STATUSES } });
    if (ogrs.length !== ogrIds.length) {
      return res.status(400).json({ message: `All OGRs must be in one of the following statuses: ${ACCEPTABLE_STATUSES.join(', ')}` });
    }
    // Aggregate students
    // Support two modes:
    // - 'semester' (default): group OGRs by semester/year and compute GPA per student for each semester
    // - 'cgpa': aggregate all courses across the provided OGRs (irrespective of semester) and compute CGPA per student
    const mode = req.body.mode || 'semester';

    // Build mapping: semester -> matric -> { matric, name?, courses: [] }
    const semesterMap = {};
    ogrs.forEach(ogr => {
      const sem = ogr.semester || 'unknown';
      if (!semesterMap[sem]) semesterMap[sem] = {};
      const studs = ogr.parsedJson && Array.isArray(ogr.parsedJson.students) ? ogr.parsedJson.students : [];
      studs.forEach(s => {
        const m = s.matric || s.studentId;
        if (!m) return;
        if (!semesterMap[sem][m]) semesterMap[sem][m] = { matric: m, name: s.name || s.studentName || '', courses: [] };
        // append courses if present
        if (Array.isArray(s.courses)) {
          semesterMap[sem][m].courses.push(...s.courses.map(c => ({ code: c.code || c.course || c.courseCode, grade: c.grade, score: c.score, creditUnit: c.creditUnit ?? c.credit })));
        }
      });
    });

    let computedJson = { engineVersion: engineVersion || 'v1.0' };
    if (mode === 'cgpa') {
      // merge all semesters into one student map
      const allMap = {};
      Object.keys(semesterMap).forEach(sem => {
        Object.values(semesterMap[sem]).forEach((s) => {
          if (!allMap[s.matric]) allMap[s.matric] = { matric: s.matric, name: s.name || '', courses: [] };
          allMap[s.matric].courses.push(...s.courses);
        });
      });
      const students = Object.values(allMap);
      const computedStudents = computeResults(students);
      // attach courses and name back to computed students for richer output
      const computedWithCourses = computedStudents.map(cs => {
        const orig = students.find(s => s.matric === cs.matric);
        return { ...cs, name: orig?.name || '', courses: orig?.courses || [] };
      });
      computedJson.students = computedWithCourses;
      computedJson.mode = 'cgpa';
    } else {
      // semester mode: compute per semester
      const groups = Object.keys(semesterMap).map(sem => {
        const students = Object.values(semesterMap[sem]);
        const computedStudents = computeResults(students);
        // attach original courses and name to the computed rows
        const computedWithCourses = computedStudents.map(cs => {
          const orig = students.find(s => s.matric === cs.matric);
          return { ...cs, name: orig?.name || '', courses: orig?.courses || [] };
        });
        return { semester: sem, students: computedWithCourses };
      });
      computedJson.groups = groups;
      computedJson.mode = 'semester';
    }
    // Compute hash
    const canonicalString = JSON.stringify(computedJson);
    const computedHash = '0x' + crypto.createHash('sha256').update(canonicalString).digest('hex');
    // Anchor event
    const anchor = {
      event: 'COMPUTATION',
      actor: req.user.id,
      timestamp: new Date().toISOString(),
      computedHash,
      engineVersion: computedJson.engineVersion
    };
    // Store computation
    const computation = new Computation({
      ogrIds,
      computedJson,
      computedHash,
      engineVersion: computedJson.engineVersion,
      initiatedBy: req.user.id,
      status: 'computed',
      anchor
    });
    await computation.save();
    res.status(201).json({ computationId: computation._id, status: computation.status });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getComputation = async (req, res) => {
  try {
    const computation = await Computation.findById(req.params.computationId).populate('initiatedBy', 'name email role');
    if (!computation) return res.status(404).json({ message: 'Computation not found' });
    res.json({
      computationId: computation._id,
      computedJson: computation.computedJson,
      computedHash: computation.computedHash,
      engineVersion: computation.engineVersion,
      initiatedBy: computation.initiatedBy,
      status: computation.status,
      anchor: computation.anchor
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.verifyComputation = async (req, res) => {
  try {
    const computation = await Computation.findById(req.params.computationId);
    if (!computation) return res.status(404).json({ message: 'Computation not found' });
    // Recompute hash
    const canonicalString = JSON.stringify(computation.computedJson);
    const recomputedHash = '0x' + crypto.createHash('sha256').update(canonicalString).digest('hex');
    const match = recomputedHash === computation.computedHash;
    res.json({
      computationId: computation._id,
      storedHash: computation.computedHash,
      recomputedHash,
      match,
      anchor: computation.anchor
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.verifyTxId = async (req, res) => {
  try {
    // TODO: Integrate Hedera SDK to fetch message by txId
    // For now, mock response
    const { txId } = req.params;
    res.json({
      txId,
      consensusTimestamp: 'mock-timestamp',
      anchoredHash: 'mock-hash',
      match: true // Replace with real comparison
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Generate a PDF report for a saved computation and stream it back
exports.downloadComputationPdf = async (req, res) => {
  try {
    const computation = await Computation.findById(req.params.computationId).populate('initiatedBy', 'name email role');
    if (!computation) return res.status(404).json({ message: 'Computation not found' });
    // Try to require PDFKit dynamically so the app doesn't crash if the
    // optional dependency isn't installed. If missing, return a helpful error.
    let PDFDocument;
    try {
      PDFDocument = require('pdfkit');
    } catch (e) {
      return res.status(500).json({ message: 'PDF generation dependency not installed. Run "npm install pdfkit" in the backend.' });
    }

    // Create PDF document in memory and stream
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="computation-${computation._id}.pdf"`);

    // Pipe PDF to response
    doc.pipe(res);

    // Header
    doc.fontSize(18).text('GPA / CGPA Computation Report', { align: 'center' });
    doc.moveDown();

    doc.fontSize(10).text(`Computation ID: ${computation._id}`);
    doc.text(`Initiated By: ${computation.initiatedBy?.name || computation.initiatedBy || '—'}`);
    doc.text(`Engine Version: ${computation.engineVersion || '—'}`);
    doc.text(`Status: ${computation.status || '—'}`);
    doc.text(`Timestamp: ${computation.anchor?.timestamp || computation.createdAt || new Date().toISOString()}`);
    doc.moveDown();

    // Table header
    doc.fontSize(12).text('Student Results', { underline: true });
    doc.moveDown(0.5);

    const cjson = computation.computedJson || {};
    if (cjson.mode === 'semester' && Array.isArray(cjson.groups) && cjson.groups.length) {
      // For each semester, render a small table with courses per student
      for (const group of cjson.groups) {
        doc.moveDown();
        doc.fontSize(12).text(`Semester: ${group.semester}`, { underline: true });
        doc.moveDown(0.5);
        // For each student, render matric, name, then a small list of courses
        for (const s of group.students) {
          doc.fontSize(10).text(`${s.matric || ''} — ${s.name || ''}`);
          // render course lines indented
          if (Array.isArray(s.courses) && s.courses.length) {
            for (const c of s.courses) {
              doc.fontSize(9).text(`  ${c.code || '-'}  ${c.grade || ''}  ${c.creditUnit ?? ''}`, { indent: 20 });
            }
          }
          // show summary (GPA/CGPA/Class)
          doc.fontSize(9).text(`  GPA: ${s.gpa ?? ''}  CGPA: ${s.cgpa ?? ''}  Class: ${s.classOfDegree || s.class || ''}`, { indent: 20 });
          doc.moveDown(0.5);
        }
        doc.addPageIfNeeded && doc.addPageIfNeeded();
      }
    } else {
      const students = cjson.students || [];
      if (!students.length) {
        doc.text('No computed student records available.');
      } else {
        // simple table-like output
        const tableTop = doc.y;
        doc.fontSize(10);
        // columns: Matric, Name, GPA, CGPA, Class
        students.forEach((s, i) => {
          const y = tableTop + i * 18;
          doc.text(s.matric || s.studentId || '', 50, y);
          doc.text(s.name || s.studentName || '', 140, y, { width: 220 });
          doc.text((s.gpa ?? s.gpaFinal ?? '').toString(), 370, y);
          doc.text((s.cgpa ?? '').toString(), 420, y);
          doc.text((s.class || s.degree || '').toString(), 480, y);
        });
      }
    }

    doc.end();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
