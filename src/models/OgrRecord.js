const mongoose = require('mongoose');

const ogrRecordSchema = new mongoose.Schema({
  courseCode: { type: String, required: true },
  semester: { type: String, required: true },
  uploader: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  filePath: { type: String, required: true },
  notes: { type: String },
  status: { type: String, enum: ['parsing', 'parsed', 'submitted', 'hod_signed', 'computed', 'dean_signed', 'finalized', 'rejected'], default: 'parsing' },
  payloadHash: { type: String },
  parsedJson: { type: mongoose.Schema.Types.Mixed },
  anchors: [{ type: mongoose.Schema.Types.Mixed }],
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('OgrRecord', ogrRecordSchema);
