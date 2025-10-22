const mongoose = require('mongoose');

const computationSchema = new mongoose.Schema({
  ogrIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'OgrRecord' }],
  computedJson: { type: mongoose.Schema.Types.Mixed },
  computedHash: { type: String },
  engineVersion: { type: String, default: 'v1.0' },
  initiatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  status: { type: String, default: 'computed' },
  anchor: { type: mongoose.Schema.Types.Mixed },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Computation', computationSchema);
