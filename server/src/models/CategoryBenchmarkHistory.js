const mongoose = require('mongoose');

// Category-specific benchmark index history (Nifty Midcap 150, Nifty
// Smallcap 250) — additive alongside NiftyHistory (which stays the
// always-on default benchmark everywhere it's already used); this powers
// an *extra* category-aware alpha figure for Mid Cap / Small Cap schemes,
// it doesn't replace anything existing.
const categoryBenchmarkHistorySchema = new mongoose.Schema(
  {
    categoryKey: { type: String, required: true }, // matches CATEGORIES, e.g. "Mid Cap"
    tradeDate: { type: Date, required: true },
    closingValue: { type: Number, required: true },
  },
  { collection: 'category_benchmark_history' }
);

categoryBenchmarkHistorySchema.index({ categoryKey: 1, tradeDate: 1 }, { unique: true });

module.exports = mongoose.model('CategoryBenchmarkHistory', categoryBenchmarkHistorySchema);
