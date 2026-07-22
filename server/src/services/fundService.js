const SchemeMaster = require('../models/SchemeMaster');
const NavHistory = require('../models/NavHistory');
const NiftyHistory = require('../models/NiftyHistory');
const FundAnalyticsSnapshot = require('../models/FundAnalyticsSnapshot');
const HttpError = require('../utils/httpError');
const { resolvePeriod } = require('./periodService');
const categoryBenchmarkService = require('./categoryBenchmarkService');

async function search(query, { limit = 20 } = {}) {
  const trimmed = String(query ?? '').trim();
  if (!trimmed) return [];

  const numeric = Number(trimmed);
  const nameRegex = new RegExp(trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

  const filter = Number.isFinite(numeric) && trimmed !== ''
    ? { $or: [{ schemeName: nameRegex }, { amcName: nameRegex }, { schemeCode: numeric }] }
    : { $or: [{ schemeName: nameRegex }, { amcName: nameRegex }] };

  return SchemeMaster.find(filter).limit(limit).lean();
}

async function getLatestAnalysisDate() {
  const latestNifty = await NiftyHistory.findOne().sort({ tradeDate: -1 }).lean();
  if (!latestNifty) {
    throw new HttpError(503, 'No benchmark data available. Run the seed script first.');
  }
  return latestNifty.tradeDate;
}

async function getComparisonSeries(schemeCode, periodQuery) {
  const scheme = await SchemeMaster.findOne({ schemeCode }).lean();
  if (!scheme) {
    throw new HttpError(404, `Unknown scheme code ${schemeCode}`);
  }

  const analysisDate = await getLatestAnalysisDate();
  const { startDate, endDate, label } = resolvePeriod(periodQuery, analysisDate);

  const [navPoints, niftyPoints] = await Promise.all([
    NavHistory.find({ schemeCode, navDate: { $gte: startDate, $lte: endDate } }).sort({ navDate: 1 }).lean(),
    NiftyHistory.find({ tradeDate: { $gte: startDate, $lte: endDate } }).sort({ tradeDate: 1 }).lean(),
  ]);

  if (navPoints.length === 0 || niftyPoints.length === 0) {
    throw new HttpError(404, `No data available for scheme ${schemeCode} in period ${label}`);
  }

  const fundBase = navPoints[0].navValue;
  const niftyBase = niftyPoints[0].closingValue;

  return {
    schemeCode,
    schemeName: scheme.schemeName,
    amcName: scheme.amcName,
    category: scheme.category,
    schemeType: scheme.schemeType,
    planType: scheme.planType,
    optionType: scheme.optionType,
    period: label,
    fundSeries: navPoints.map((p) => ({
      date: p.navDate,
      navValue: p.navValue,
      normalizedValue: (p.navValue / fundBase) * 100,
    })),
    niftySeries: niftyPoints.map((p) => ({
      date: p.tradeDate,
      closingValue: p.closingValue,
      normalizedValue: (p.closingValue / niftyBase) * 100,
    })),
  };
}

async function getStats(schemeCode, periodQuery) {
  const scheme = await SchemeMaster.findOne({ schemeCode }).lean();
  if (!scheme) {
    throw new HttpError(404, `Unknown scheme code ${schemeCode}`);
  }

  const analysisDate = await getLatestAnalysisDate();
  const { startDate, endDate, label } = resolvePeriod(periodQuery, analysisDate);

  const snapshot = await FundAnalyticsSnapshot.findOne({ schemeCode, period: label }).lean();
  if (!snapshot) {
    return { available: false, reason: 'insufficient_history', schemeCode, period: label };
  }

  const categoryBenchmark = await categoryBenchmarkService.getCategoryAlpha(schemeCode, scheme.category, startDate, endDate);

  return {
    available: true,
    schemeCode,
    schemeName: scheme.schemeName,
    period: label,
    returnPct: snapshot.returnPct,
    alpha: snapshot.alpha,
    beta: snapshot.beta,
    correlation: snapshot.correlation,
    trackingError: snapshot.trackingError,
    trackingScore: snapshot.trackingScore,
    currentNav: snapshot.currentNav,
    sharpeRatio: snapshot.sharpeRatio ?? null,
    sortinoRatio: snapshot.sortinoRatio ?? null,
    maxDrawdownPct: snapshot.maxDrawdownPct ?? null,
    recoveryDays: snapshot.recoveryDays ?? null,
    upsideCapturePct: snapshot.upsideCapturePct ?? null,
    downsideCapturePct: snapshot.downsideCapturePct ?? null,
    categoryBenchmark,
    computedAt: snapshot.computedAt,
  };
}

module.exports = { search, getComparisonSeries, getStats, getLatestAnalysisDate };
