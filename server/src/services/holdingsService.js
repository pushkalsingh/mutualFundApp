const FundHoldings = require('../models/FundHoldings');
const StockSnapshot = require('../models/StockSnapshot');

async function getHoldings(schemeCode) {
  const doc = await FundHoldings.findOne({ schemeCode }).lean();
  if (!doc) {
    return { available: false, schemeCode };
  }

  const stockSearchIds = doc.holdings.map((h) => h.stockSearchId).filter(Boolean);
  const snapshots = await StockSnapshot.find({ stockSearchId: { $in: stockSearchIds } }).lean();
  const snapshotById = new Map(snapshots.map((s) => [s.stockSearchId, s]));

  const holdings = doc.holdings.map((h) => {
    const snapshot = h.stockSearchId ? snapshotById.get(h.stockSearchId) : null;
    return {
      companyName: h.companyName,
      sectorName: h.sectorName,
      corpusPercent: h.corpusPercent,
      capCategory: snapshot?.capCategory ?? 'Unknown',
      marketCapCr: snapshot?.marketCapCr ?? null,
      currentPrice: snapshot?.currentPrice ?? null,
      sixMonthReturnPct: snapshot?.sixMonthReturnPct ?? null,
      trend: snapshot?.trend ?? 'Unknown',
    };
  });

  return {
    available: true,
    schemeCode,
    portfolioDate: doc.portfolioDate,
    fetchedAt: doc.fetchedAt,
    holdings,
  };
}

module.exports = { getHoldings };
