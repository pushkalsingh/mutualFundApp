const mongoose = require('mongoose');

// One row per (user, fund, purchase lot). A user can hold the same fund
// via multiple lots (e.g. bought more later) — kept as separate documents
// rather than merged, so each lot's own purchase NAV/date is preserved for
// accurate gain/loss (mirrors how real SIP/lumpsum investors think about
// their holdings).
const portfolioHoldingSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'User', index: true },
    schemeCode: { type: Number, required: true },
    schemeName: { type: String, required: true }, // snapshotted at add-time for display even if scheme_master changes
    investedAmount: { type: Number, required: true, min: 0 },
    purchaseDate: { type: Date, required: true },
    purchaseNav: { type: Number, required: true },
    units: { type: Number, required: true },
  },
  { timestamps: true, collection: 'portfolio_holdings' }
);

module.exports = mongoose.model('PortfolioHolding', portfolioHoldingSchema);
