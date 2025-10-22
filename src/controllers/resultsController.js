const OgrRecord = require('../models/OgrRecord');

// Helper: statuses considered "approved enough" to surface as approved results
// 'finalized' is equivalent to 'final_approved' for display purposes; keep it out of the non-final approved list
const APPROVED_STATUSES = ['hod_signed', 'dean_signed', 'dvc_signed', 'approved'];

exports.getApprovedResults = async (req, res) => {
  try {
    // For listing approved results we want to include both non-final approved statuses
    // and final statuses (e.g., 'finalized' / 'final_approved') so the UI shows them.
    const VISIBLE_APPROVED_STATUSES = [...APPROVED_STATUSES, 'finalized', 'final_approved'];
    const ogs = await OgrRecord.find({ status: { $in: VISIBLE_APPROVED_STATUSES }, parsedJson: { $exists: true } }).populate('uploader', 'name email role');
    const items = [];
    ogs.forEach(o => {
      const students = o.parsedJson?.students || [];
      students.forEach((s) => {
        const courses = s.courses || [];
        courses.forEach((c) => {
          items.push({
            id: `${o._id}-${s.matric || s.studentId}-${c.code || c.course}`,
            ogrId: o._id,
            courseCode: c.code || c.course || o.courseCode,
            courseName: c.courseName || c.name || null,
            studentId: s.matric || s.studentId,
            studentName: s.name || s.studentName,
            score: c.score ?? null,
            grade: c.grade || null,
            creditUnit: c.creditUnit ?? c.credit ?? null,
            semester: o.semester,
            uploadedBy: o.uploader,
            uploadedAt: o.createdAt,
            status: o.status,
            anchors: o.anchors || []
          });
        });
      });
    });
    res.json({ items });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getRejectedResults = async (req, res) => {
  try {
    const ogs = await OgrRecord.find({ status: 'rejected', parsedJson: { $exists: true } }).populate('uploader', 'name email role');
    const items = [];
    ogs.forEach(o => {
      const students = o.parsedJson?.students || [];
      students.forEach((s) => {
        const courses = s.courses || [];
        courses.forEach((c) => {
          items.push({
            id: `${o._id}-${s.matric || s.studentId}-${c.code || c.course}`,
            ogrId: o._id,
            courseCode: c.code || c.course || o.courseCode,
            courseName: c.courseName || c.name || null,
            studentId: s.matric || s.studentId,
            studentName: s.name || s.studentName,
            score: c.score ?? null,
            grade: c.grade || null,
            creditUnit: c.creditUnit ?? c.credit ?? null,
            semester: o.semester,
            uploadedBy: o.uploader,
            uploadedAt: o.createdAt,
            status: o.status,
            anchors: o.anchors || []
          });
        });
      });
    });
    res.json({ items });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Return pending results relevant to the authenticated user based on their role.
exports.getPendingResults = async (req, res) => {
  try {
    const userRole = req.user.role;
    // Map role to OGR status that this role should act on
    const roleToStatus = {
      'HOD': 'submitted',
      'DEAN': 'hod_signed',
      'DVC': 'dean_signed',
      'VC': 'dvc_signed'
    };

    const status = roleToStatus[userRole];
    if (!status) return res.json({ items: [] });

    const ogs = await OgrRecord.find({ status, parsedJson: { $exists: true } }).populate('uploader', 'name email role');
    const items = [];
    ogs.forEach(o => {
      const students = o.parsedJson?.students || [];
      students.forEach((s) => {
        const courses = s.courses || [];
        courses.forEach((c) => {
          items.push({
            id: `${o._id}-${s.matric || s.studentId}-${c.code || c.course}`,
            ogrId: o._id,
            courseCode: c.code || c.course || o.courseCode,
            courseName: c.courseName || c.name || null,
            studentId: s.matric || s.studentId,
            studentName: s.name || s.studentName,
            score: c.score ?? null,
            grade: c.grade || null,
            creditUnit: c.creditUnit ?? c.credit ?? null,
            semester: o.semester,
            uploadedBy: o.uploader,
            status: o.status,
            anchors: o.anchors || []
          });
        });
      });
    });

    res.json({ items });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Dashboard stats for authenticated user
exports.getDashboardStats = async (req, res) => {
  try {
    // Find OGR records relevant to this user
    const userId = req.user.id;
    // For simplicity, count OGRs where uploader == userId or where approvalChain mentions the user
    const totalResults = await require('../models/OgrRecord').countDocuments({ parsedJson: { $exists: true } });

    // Compute pendingApproval based on the user's role.
    // Approver roles act on specific statuses (same mapping as getPendingResults)
    const roleToStatus = {
      'HOD': 'submitted',
      'DEAN': 'hod_signed',
      'DVC': 'dean_signed',
      'VC': 'dvc_signed'
    };
    const userRole = req.user.role;
    let pendingApproval = 0;
    if (roleToStatus[userRole]) {
      // Count all OGRs currently at the status this role should act on
      pendingApproval = await require('../models/OgrRecord').countDocuments({ status: roleToStatus[userRole], parsedJson: { $exists: true } });
    } else {
      // Fallback: count submitted OGRs uploaded by this user
      pendingApproval = await require('../models/OgrRecord').countDocuments({ uploader: userId, status: 'submitted', parsedJson: { $exists: true } });
    }

  // approvedCount should count non-final approved statuses + final equivalents
  const approvedCount = await require('../models/OgrRecord').countDocuments({ status: { $in: ['hod_signed', 'dean_signed', 'dvc_signed', 'approved'] }, parsedJson: { $exists: true } });

  const rejectedCount = await require('../models/OgrRecord').countDocuments({ status: 'rejected', parsedJson: { $exists: true } });

  // finalApproved should count both explicit 'final_approved' and 'finalized'
  const finalApprovedCount = await require('../models/OgrRecord').countDocuments({ status: { $in: ['final_approved', 'finalized'] }, parsedJson: { $exists: true } });

    res.json({
      totalResults,
      pendingApproval,
      approved: approvedCount,
      rejected: rejectedCount,
      finalApproved: finalApprovedCount,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
