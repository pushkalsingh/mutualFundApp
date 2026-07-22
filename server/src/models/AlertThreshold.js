const mongoose = require('mongoose');

const alertThresholdSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'User', index: true },
    schemeCode: { type: Number, required: true },
    schemeName: { type: String, required: true },
    metric: { type: String, required: true, enum: ['returnPct', 'currentNav'] },
    period: { type: String, default: '6M' }, // only meaningful for metric: 'returnPct'
    condition: { type: String, required: true, enum: ['above', 'below'] },
    thresholdValue: { type: Number, required: true },
    active: { type: Boolean, default: true },
    lastTriggeredAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'alert_thresholds' }
);

module.exports = mongoose.model('AlertThreshold', alertThresholdSchema);
