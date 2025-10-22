const mongoose = require('mongoose');

const ogrRecordSchema = new mongoose.Schema({
  courseCode: { type: String, required: true },
  semester: { type: String, required: true },
  uploader: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  filePath: { type: String, required: true },
  notes: { type: String },
  // Include all statuses used by the approval workflow
  status: { type: String, enum: ['parsing', 'parsed', 'submitted', 'hod_signed', 'dean_signed', 'dvc_signed', 'computed', 'finalized', 'approved', 'final_approved', 'rejected'], default: 'parsing' },
  payloadHash: { type: String },
  parsedJson: { type: mongoose.Schema.Types.Mixed },
  anchors: [{ type: mongoose.Schema.Types.Mixed }],
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('OgrRecord', ogrRecordSchema);
