const mongoose = require('mongoose');

const navHistorySchema = new mongoose.Schema(
  {
    schemeCode: { type: Number, required: true },
    navDate: { type: Date, required: true },
    navValue: { type: Number, required: true },
  },
  { collection: 'nav_history' }
);

// One document per (schemeCode, navDate). This compound index also serves
// ascending range scans and "latest NAV" lookups (Mongo can traverse a
// compound index in reverse), so no second index is needed.
navHistorySchema.index({ schemeCode: 1, navDate: 1 }, { unique: true });

module.exports = mongoose.model('NavHistory', navHistorySchema);
