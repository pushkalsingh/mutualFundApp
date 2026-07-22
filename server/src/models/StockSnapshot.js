const mongoose = require('mongoose');

// Per-company market data for stocks appearing in fund holdings, joined in
// by holdingsService when serving GET /api/funds/:schemeCode/holdings.
// Sourced from Groww's stock pages (market cap, ticker, day price) plus
// Yahoo Finance (6-month price history for the return/trend calc) — see
// ../ingestion/sources/growwStockSource.js for the caveats, which mirror
// growwHoldingsSource.js's (undocumented pages, ToS considerations).
const stockSnapshotSchema = new mongoose.Schema(
  {
    stockSearchId: { type: String, required: true, unique: true },
    companyName: { type: String },
    nseSymbol: { type: String },
    isin: { type: String },
    marketCapCr: { type: Number },
    // Approximate classification (see growwStockSource.js) — AMFI's actual
    // Large/Mid/Small Cap definition is a bi-annual *rank* by market cap
    // (top 100 / next 150 / rest), not a fixed rupee threshold. This is a
    // commonly-used threshold heuristic, not the official SEBI/AMFI list.
    capCategory: { type: String, enum: ['Large Cap', 'Mid Cap', 'Small Cap', 'Unknown'], default: 'Unknown' },
    currentPrice: { type: Number },
    sixMonthReturnPct: { type: Number },
    // Simple derived label from sixMonthReturnPct (see growwStockSource.js
    // TREND_THRESHOLD_PCT) — not a technical/statistical trend signal.
    trend: { type: String, enum: ['Rising', 'Falling', 'Flat', 'Unknown'], default: 'Unknown' },
    fetchedAt: { type: Date, default: Date.now },
  },
  { collection: 'stock_snapshot' }
);

module.exports = mongoose.model('StockSnapshot', stockSnapshotSchema);
