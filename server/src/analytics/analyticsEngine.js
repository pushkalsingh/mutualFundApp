const NavHistory = require('../models/NavHistory');
const math = require('./math');
const { findFirstOnOrAfter, latestPoint } = require('../utils/dateUtils');
const { RISK_FREE_RATE_PCT } = require('../config/constants');

// Aligns a fund's NAV series with the Nifty series on the intersection of
// trading dates present in both, so holidays/missing days on either side
// don't skew daily-return-based stats (correlation/beta/tracking error).
function alignSeries(navPoints, niftyPoints) {
  const niftyByDate = new Map(niftyPoints.map((p) => [p.tradeDate.toISOString().slice(0, 10), p.closingValue]));
  const alignedNav = [];
  const alignedNifty = [];
  for (const point of navPoints) {
    const key = point.navDate.toISOString().slice(0, 10);
    if (niftyByDate.has(key)) {
      alignedNav.push(point.navValue);
      alignedNifty.push(niftyByDate.get(key));
    }
  }
  return { alignedNav, alignedNifty };
}

// Computes the analytics snapshot for one scheme over [startDate, endDate].
// `niftyPoints` (ascending, within range) and `niftyReturnPct` are computed
// once per batch run by the caller and passed in, rather than recomputed
// per fund.
async function computeSnapshotForScheme({ schemeCode, startDate, endDate, niftyPoints, niftyReturnPct, weights }) {
  const navPoints = await NavHistory.find({
    schemeCode,
    navDate: { $gte: startDate, $lte: endDate },
  })
    .sort({ navDate: 1 })
    .lean();

  if (navPoints.length < 2) {
    return null; // insufficient history
  }

  const navStartPoint = findFirstOnOrAfter(navPoints, startDate, 'navDate');
  const navEndPoint = latestPoint(navPoints);
  if (!navStartPoint || !navEndPoint || navStartPoint === navEndPoint) {
    return null;
  }

  const returnPct = math.pctReturn(navStartPoint.navValue, navEndPoint.navValue);
  const alpha = returnPct - niftyReturnPct;

  const { alignedNav, alignedNifty } = alignSeries(navPoints, niftyPoints);
  if (alignedNav.length < 3) {
    return null; // not enough overlapping trading days for meaningful stats
  }

  const fundDailyReturns = math.dailyReturns(alignedNav);
  const niftyDailyReturns = math.dailyReturns(alignedNifty);

  const correlation = math.correlation(fundDailyReturns, niftyDailyReturns);
  const beta = math.regressionBeta(fundDailyReturns, niftyDailyReturns);
  const trackingError = math.trackingErrorStat(fundDailyReturns, niftyDailyReturns);
  const trackingScoreValue = math.trackingScore({ correlation, trackingError, beta }, weights);

  const sharpeRatio = math.sharpeRatio(fundDailyReturns, RISK_FREE_RATE_PCT);
  const sortinoRatio = math.sortinoRatio(fundDailyReturns, RISK_FREE_RATE_PCT);
  const { maxDrawdownPct, peakIdx, troughIdx } = math.maxDrawdown(alignedNav);
  const recoveryDays = math.recoveryDays(alignedNav, peakIdx, troughIdx);
  const { upsideCapturePct, downsideCapturePct } = math.captureRatios(fundDailyReturns, niftyDailyReturns);

  return {
    schemeCode,
    returnPct,
    alpha,
    beta,
    correlation,
    trackingError,
    trackingScore: trackingScoreValue,
    currentNav: navEndPoint.navValue,
    sharpeRatio,
    sortinoRatio,
    maxDrawdownPct,
    recoveryDays,
    upsideCapturePct,
    downsideCapturePct,
  };
}

module.exports = { computeSnapshotForScheme, alignSeries };
