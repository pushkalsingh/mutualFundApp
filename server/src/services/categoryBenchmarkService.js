const CategoryBenchmarkHistory = require('../models/CategoryBenchmarkHistory');
const NavHistory = require('../models/NavHistory');
const math = require('../analytics/math');
const { findFirstOnOrAfter, latestPoint } = require('../utils/dateUtils');
const { CATEGORY_BENCHMARKS } = require('../config/constants');

// Additive alpha figure vs. a category-appropriate benchmark (Nifty Midcap
// 150 / Smallcap 250) for Mid Cap / Small Cap schemes — computed live, same
// cheap-per-request pattern as fundService.getComparisonSeries, rather than
// added to the nightly batch snapshot (keeps FundAnalyticsSnapshot/
// runAnalytics.js, which every leaderboard depends on, untouched). Returns
// null for categories with no defined benchmark or insufficient overlap —
// callers should treat that as "not applicable" rather than an error.
async function getCategoryAlpha(schemeCode, category, startDate, endDate) {
  const benchmarkDef = CATEGORY_BENCHMARKS[category];
  if (!benchmarkDef) return null;

  const [navPoints, benchPoints] = await Promise.all([
    NavHistory.find({ schemeCode, navDate: { $gte: startDate, $lte: endDate } }).sort({ navDate: 1 }).lean(),
    CategoryBenchmarkHistory.find({ categoryKey: category, tradeDate: { $gte: startDate, $lte: endDate } })
      .sort({ tradeDate: 1 })
      .lean(),
  ]);
  if (navPoints.length < 2 || benchPoints.length < 2) return null;

  const navStart = findFirstOnOrAfter(navPoints, startDate, 'navDate');
  const navEnd = latestPoint(navPoints);
  const benchStart = findFirstOnOrAfter(benchPoints, startDate, 'tradeDate');
  const benchEnd = latestPoint(benchPoints);
  if (!navStart || !navEnd || !benchStart || !benchEnd || navStart === navEnd) return null;

  const fundReturnPct = math.pctReturn(navStart.navValue, navEnd.navValue);
  const benchmarkReturnPct = math.pctReturn(benchStart.closingValue, benchEnd.closingValue);

  return {
    benchmarkLabel: benchmarkDef.label,
    benchmarkReturnPct,
    categoryAlpha: fundReturnPct - benchmarkReturnPct,
  };
}

module.exports = { getCategoryAlpha };
