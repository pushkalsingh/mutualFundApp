const mongoose = require('mongoose');

// A hypothetical/what-if portfolio (distinct from PortfolioHolding, which
// tracks a user's *real* holdings with real purchase dates). No purchase
// date or NAV lock-in here — just "if I put this much into these funds
// starting today," used as input to the scenario simulator
// (analytics/scenarioEngine.js). A user can save several of these to
// compare different hypothetical allocations.
const testPortfolioSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'User', index: true },
    name: { type: String, required: true, trim: true },
    holdings: [
      {
        _id: false,
        schemeCode: { type: Number, required: true },
        schemeName: { type: String, required: true },
        amount: { type: Number, required: true, min: 0 },
      },
    ],
  },
  { timestamps: true, collection: 'test_portfolios' }
);

module.exports = mongoose.model('TestPortfolio', testPortfolioSchema);
