const mongoose = require('mongoose');

// Module D's "AUM Trend Analysis": AMFI/AAUM data is only ever a
// point-in-time snapshot (no free historical time-series feed exists), so
// this collection accumulates one data point per scheme per day as the
// daily refresh job runs (see ingestion/ingestAum.js) — a real trend that
// builds up over the app's operating history, rather than a fabricated
// backfill of dates before this feature existed.
const aumHistorySchema = new mongoose.Schema(
  {
    schemeCode: { type: Number, required: true },
    date: { type: Date, required: true },
    aumCr: { type: Number, required: true },
  },
  { collection: 'aum_history' }
);

aumHistorySchema.index({ schemeCode: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('AumHistory', aumHistorySchema);
