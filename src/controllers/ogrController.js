const OgrRecord = require('../models/OgrRecord');
const path = require('path');
const fs = require('fs');
const { parseOgrPDF } = require('../workers/parserWorker');

// Placeholder for OGR logic
exports.uploadOgr = async (req, res) => {
  try {
    const { courseCode, semester, notes } = req.body;
    const file = req.file;
    if (!file || !courseCode || !semester) {
      return res.status(400).json({ message: 'Missing required fields' });
    }
    const ogrRecord = new OgrRecord({
      courseCode,
      semester,
      uploader: req.user.id,
      filePath: file.path,
      notes,
      status: 'parsing',
      anchors: []
    });
    await ogrRecord.save();
    res.status(201).json({ ogrId: ogrRecord._id, status: ogrRecord.status });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getOgrSummary = async (req, res) => {
  try {
    const ogr = await OgrRecord.findById(req.params.ogrId).populate('uploader', 'name email role');
    if (!ogr) return res.status(404).json({ message: 'OGR not found' });
    res.json({
      ogrId: ogr._id,
      courseCode: ogr.courseCode,
      semester: ogr.semester,
      uploader: ogr.uploader,
      notes: ogr.notes,
      status: ogr.status,
      parsedJson: ogr.parsedJson,
      anchors: ogr.anchors
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Fetch OGRs uploaded by the authenticated user
exports.getOgrsByUploader = async (req, res) => {
  try {
    const ogrs = await OgrRecord.find({ uploader: req.user.id }).sort({ createdAt: -1 });
    const list = ogrs.map(o => ({
      ogrId: o._id,
      courseCode: o.courseCode,
      semester: o.semester,
      status: o.status,
      uploadedAt: o.createdAt,
      notes: o.notes
    }));
    res.json({ items: list });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.downloadOgr = async (req, res) => {
  try {
    const ogr = await OgrRecord.findById(req.params.ogrId);
    if (!ogr) return res.status(404).json({ message: 'OGR not found' });
    const filePath = path.resolve(ogr.filePath);
    if (!fs.existsSync(filePath)) return res.status(404).json({ message: 'File not found' });
    res.download(filePath);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.confirmOgr = async (req, res) => {
  try {
    const ogr = await OgrRecord.findById(req.params.ogrId);
    if (!ogr) return res.status(404).json({ message: 'OGR not found' });
    if (ogr.uploader.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    // Parse PDF and update parsedJson
    const parsed = await parseOgrPDF(path.resolve(ogr.filePath));
    ogr.status = 'submitted';
    ogr.parsedJson = parsed;
    // Simulate anchoring (add anchor event)
    ogr.anchors.push({
      event: 'OGR_SUBMISSION',
      actor: req.user.id,
      timestamp: new Date().toISOString(),
      payloadHash: ogr.payloadHash || 'mock-hash'
    });
    await ogr.save();
    res.json({ message: 'OGR confirmed, parsed, and anchored', ogrId: ogr._id, status: ogr.status, parsedJson: parsed });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.approveOgr = async (req, res) => {
  try {
    const ogr = await OgrRecord.findById(req.params.ogrId);
    if (!ogr) return res.status(404).json({ message: 'OGR not found' });
    // Determine next role based on current status
    const statusRoleMap = {
      submitted: 'HOD',
      hod_signed: 'DEAN',
      dean_signed: 'DVC',
      dvc_signed: 'VC'
    };
    const nextStatusMap = {
      submitted: 'hod_signed',
      hod_signed: 'dean_signed',
      dean_signed: 'dvc_signed',
      dvc_signed: 'finalized'
    };
    const requiredRole = statusRoleMap[ogr.status];
    if (!requiredRole || req.user.role !== requiredRole) {
      return res.status(403).json({ message: 'Forbidden: role not allowed at this stage' });
    }
    ogr.status = nextStatusMap[ogr.status] || ogr.status;
    ogr.anchors.push({
      event: 'APPROVAL',
      actor: req.user.id,
      role: req.user.role,
      comment: req.body.comment,
      timestamp: new Date().toISOString()
    });
    await ogr.save();
    res.json({ message: 'OGR approved', ogrId: ogr._id, status: ogr.status });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.rejectOgr = async (req, res) => {
  try {
    const ogr = await OgrRecord.findById(req.params.ogrId);
    if (!ogr) return res.status(404).json({ message: 'OGR not found' });
    // Only current approver can reject
    const statusRoleMap = {
      submitted: 'HOD',
      hod_signed: 'DEAN',
      dean_signed: 'DVC',
      dvc_signed: 'VC'
    };
    const requiredRole = statusRoleMap[ogr.status];
    if (!requiredRole || req.user.role !== requiredRole) {
      return res.status(403).json({ message: 'Forbidden: role not allowed at this stage' });
    }
    ogr.status = 'rejected';
    ogr.anchors.push({
      event: 'REJECTION',
      actor: req.user.id,
      role: req.user.role,
      reason: req.body.reason,
      timestamp: new Date().toISOString()
    });
    await ogr.save();
    res.json({ message: 'OGR rejected', ogrId: ogr._id, status: ogr.status });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.auditOgr = async (req, res) => {
  try {
    const ogr = await OgrRecord.findById(req.params.ogrId);
    if (!ogr) return res.status(404).json({ message: 'OGR not found' });
    res.json({ ogrId: ogr._id, anchors: ogr.anchors });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
