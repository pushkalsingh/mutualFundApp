const NavHistory = require('../models/NavHistory');
const SchemeMaster = require('../models/SchemeMaster');
const NiftyHistory = require('../models/NiftyHistory');
const HttpError = require('../utils/httpError');
const { addMonths, findFirstOnOrAfter } = require('../utils/dateUtils');
const { ROLLING_WINDOW_DEFINITIONS } = require('../config/constants');
const math = require('../analytics/math');

// Stride between successive rolling-window start points, in NAV-history
// array positions (~5 trading days, i.e. roughly weekly) — dense enough for
// a meaningful distribution without computing a window for every single
// trading day.
const STRIDE = 5;

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

// Module A's "Rolling Returns (1Y/3Y/5Y)": sweeps every possible
// `windowKey`-sized holding period across the fund's full NAV history and
// annualizes each one, producing a return *distribution* (vs. the single
// point-to-point return the Comparison/Leaderboard pages show). This is
// computed live rather than precomputed nightly — it's a read over one
// scheme's NAV history, not a cross-fund batch job.
async function getRollingReturns(schemeCode, windowKey) {
  const windowDef = ROLLING_WINDOW_DEFINITIONS[windowKey];
  if (!windowDef) {
    throw new HttpError(400, `Unknown rolling window "${windowKey}"`);
  }

  const scheme = await SchemeMaster.findOne({ schemeCode }).lean();
  if (!scheme) {
    throw new HttpError(404, `Unknown scheme code ${schemeCode}`);
  }

  const [navPoints, niftyPoints] = await Promise.all([
    NavHistory.find({ schemeCode }).sort({ navDate: 1 }).lean(),
    NiftyHistory.find().sort({ tradeDate: 1 }).lean(),
  ]);

  const years = windowDef.months / 12;
  const points = [];
  for (let i = 0; i < navPoints.length; i += STRIDE) {
    const startPoint = navPoints[i];
    const targetEnd = addMonths(startPoint.navDate, windowDef.months);
    const endPoint = findFirstOnOrAfter(navPoints, targetEnd, 'navDate');
    if (!endPoint) break; // window would extend past the data we have

    const annualizedPct = ((endPoint.navValue / startPoint.navValue) ** (1 / years) - 1) * 100;

    let beatBenchmark = null;
    const niftyStart = findFirstOnOrAfter(niftyPoints, startPoint.navDate, 'tradeDate');
    const niftyEnd = findFirstOnOrAfter(niftyPoints, targetEnd, 'tradeDate');
    if (niftyStart && niftyEnd) {
      const niftyAnnualizedPct = ((niftyEnd.closingValue / niftyStart.closingValue) ** (1 / years) - 1) * 100;
      beatBenchmark = annualizedPct > niftyAnnualizedPct;
    }

    points.push({ startDate: startPoint.navDate, endDate: endPoint.navDate, returnPct: annualizedPct, beatBenchmark });
  }

  if (points.length === 0) {
    return {
      available: false,
      reason: 'insufficient_history',
      schemeCode,
      schemeName: scheme.schemeName,
      window: windowDef.label,
    };
  }

  const returns = points.map((p) => p.returnPct);
  const comparable = points.filter((p) => p.beatBenchmark !== null);

  return {
    available: true,
    schemeCode,
    schemeName: scheme.schemeName,
    window: windowDef.label,
    count: points.length,
    avgReturnPct: math.mean(returns),
    medianReturnPct: median(returns),
    minReturnPct: Math.min(...returns),
    maxReturnPct: Math.max(...returns),
    stdDevPct: math.stddev(returns),
    pctPositive: (returns.filter((r) => r > 0).length / returns.length) * 100,
    pctBeatBenchmark: comparable.length > 0 ? (comparable.filter((p) => p.beatBenchmark).length / comparable.length) * 100 : null,
    points,
  };
}

module.exports = { getRollingReturns };
