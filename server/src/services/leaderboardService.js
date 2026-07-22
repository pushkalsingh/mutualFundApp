const SchemeMaster = require('../models/SchemeMaster');
const FundAnalyticsSnapshot = require('../models/FundAnalyticsSnapshot');
const NiftyHistory = require('../models/NiftyHistory');
const HttpError = require('../utils/httpError');
const { resolvePeriod } = require('./periodService');
const { LEADERBOARD_LIMIT } = require('../config/constants');
const math = require('../analytics/math');

// Sort orders per Section 5.4: corrected = ascending return (most negative
// first), risen = descending return, following-market = descending
// tracking score.
const SORT_BY_KIND = {
  corrected: { field: 'returnPct', direction: 1 },
  risen: { field: 'returnPct', direction: -1 },
  'following-market': { field: 'trackingScore', direction: -1 },
};

async function getLeaderboard(kind, { periodQuery = '6m', category, minAumCr } = {}) {
  const sortSpec = SORT_BY_KIND[kind];
  if (!sortSpec) {
    throw new HttpError(400, `Unknown leaderboard kind "${kind}"`);
  }

  const latestNifty = await NiftyHistory.findOne().sort({ tradeDate: -1 }).lean();
  if (!latestNifty) {
    throw new HttpError(503, 'No benchmark data available. Run the seed script first.');
  }
  const { startDate, endDate, label } = resolvePeriod(periodQuery, latestNifty.tradeDate);

  const niftyPoints = await NiftyHistory.find({ tradeDate: { $gte: startDate, $lte: endDate } })
    .sort({ tradeDate: 1 })
    .lean();
  const niftyReturnPct = math.pctReturn(niftyPoints[0].closingValue, niftyPoints[niftyPoints.length - 1].closingValue);

  const snapshotFilter = { period: label };
  // Section 6.4's "minimum AUM" filter — narrows to scheme codes matching
  // category and/or AUM before hitting the snapshot collection, same
  // pattern as the category-only filter this replaces.
  if (category || minAumCr != null) {
    const schemeFilter = {};
    if (category) schemeFilter.category = category;
    if (minAumCr != null) schemeFilter.aumCr = { $gte: minAumCr };
    const matchingSchemes = await SchemeMaster.find(schemeFilter).select('schemeCode').lean();
    snapshotFilter.schemeCode = { $in: matchingSchemes.map((s) => s.schemeCode) };
  }

  const snapshots = await FundAnalyticsSnapshot.find(snapshotFilter)
    .sort({ [sortSpec.field]: sortSpec.direction })
    .limit(LEADERBOARD_LIMIT)
    .lean();

  const schemeCodes = snapshots.map((s) => s.schemeCode);
  const schemes = await SchemeMaster.find({ schemeCode: { $in: schemeCodes } }).lean();
  const schemeByCode = new Map(schemes.map((s) => [s.schemeCode, s]));

  const rows = snapshots.map((snapshot, index) => {
    const scheme = schemeByCode.get(snapshot.schemeCode);
    return {
      rank: index + 1,
      schemeCode: snapshot.schemeCode,
      schemeName: scheme?.schemeName,
      amcName: scheme?.amcName,
      category: scheme?.category,
      schemeType: scheme?.schemeType,
      aumCr: scheme?.aumCr ?? null,
      returnPct: snapshot.returnPct,
      currentNav: snapshot.currentNav,
      trackingScore: snapshot.trackingScore,
      niftyReturnPct,
      beatNifty: snapshot.returnPct > niftyReturnPct,
    };
  });

  return {
    kind,
    period: label,
    asOf: latestNifty.tradeDate,
    niftyReturnPct,
    rows,
  };
}

module.exports = { getLeaderboard };
