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
    const ogrs = await OgrRecord.find({ _id: { $in: ogrIds }, status: 'hod_signed' });
    if (ogrs.length !== ogrIds.length) {
      return res.status(400).json({ message: 'All OGRs must be HOD-signed' });
    }
    // Aggregate students
    let students = [];
    ogrs.forEach(ogr => {
      if (ogr.parsedJson && Array.isArray(ogr.parsedJson.students)) {
        students.push(...ogr.parsedJson.students);
      }
    });
    // Compute GPA/CGPA/class
    const computedStudents = computeResults(students);
    const computedJson = { students: computedStudents, engineVersion: engineVersion || 'v1.0' };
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
