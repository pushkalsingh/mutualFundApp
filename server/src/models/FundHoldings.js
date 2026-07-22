const mongoose = require('mongoose');

// Top holdings (equity constituents) for a scheme, sourced from Groww's
// fund pages (see ../ingestion/sources/growwHoldingsSource.js) since AMFI/
// SEBI don't publish portfolio disclosures through a unified API. This is
// a best-effort feature layered on top of an undocumented third-party
// page — see that source file for the full caveat.
const fundHoldingsSchema = new mongoose.Schema(
  {
    schemeCode: { type: Number, required: true, unique: true },
    portfolioDate: { type: Date },
    holdings: [
      {
        _id: false,
        companyName: { type: String, required: true },
        sectorName: { type: String },
        corpusPercent: { type: Number, required: true },
        // Groww's per-stock identifier (e.g. "infosys-ltd"), null for
        // non-equity lines (cash/repo) which never reach this array anyway
        // (see growwHoldingsSource's EQUITY-only filter). Used to join in
        // market cap / price / trend data from StockSnapshot.
        stockSearchId: { type: String },
      },
    ],
    fetchedAt: { type: Date, default: Date.now },
  },
  { collection: 'fund_holdings' }
);

module.exports = mongoose.model('FundHoldings', fundHoldingsSchema);
