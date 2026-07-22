const CATEGORIES = [
  'Large Cap',
  'Mid Cap',
  'Small Cap',
  'Flexi Cap',
  'ELSS',
  'Technology',
  'Pharma & Healthcare',
  'Power & Energy',
  'Sectoral-Thematic', // fallback bucket for sector/thematic funds outside the specific themes above
  'Hybrid',
  'Multi Asset',
  'Misc', // catch-all for any real fund whose AMFI category doesn't map to a bucket above
];

const DEFAULT_TRACKING_WEIGHTS = {
  w1: Number(process.env.TRACKING_W1 ?? 0.5),
  w2: Number(process.env.TRACKING_W2 ?? 0.3),
  w3: Number(process.env.TRACKING_W3 ?? 0.2),
};

// Table-driven period definitions so custom date ranges are additive
// (extend this table / periodService), not a schema or controller
// redesign. `6m` stays the default everywhere it's unspecified (matches
// the product doc's baseline). analytics/runAnalytics.js computes a
// snapshot per scheme for every key here, so adding one is enough to
// light it up across leaderboards, sector pages, and comparison stats.
const PERIOD_DEFINITIONS = {
  '1m': { months: 1, label: '1M' },
  '3m': { months: 3, label: '3M' },
  '6m': { months: 6, label: '6M' },
  '1y': { months: 12, label: '1Y' },
};

const DEFAULT_PERIOD = '6m';

// Ingestion window (see jobs/dailyRefreshJob.js and sampleDataSource.js) —
// must be at least the longest period above plus a buffer for "first NAV
// on/after start" lookups. Widened to 15 years (mfapi.in's practical
// history horizon for most curated schemes, and well within Yahoo
// Finance's ^NSEI depth) so the Rolling Returns module (1Y/3Y/5Y windows,
// analytics/rollingReturns.js) has enough real history to build a
// meaningful distribution rather than just a handful of data points.
const INGESTION_WINDOW_MONTHS = 180;

// Rolling-return window sizes (in months) the Rolling Returns module
// supports — separate from PERIOD_DEFINITIONS above, since these describe
// a repeated holding-period window swept across history (producing a
// return *distribution*), not a single point-to-point return anchored at
// "today".
const ROLLING_WINDOW_DEFINITIONS = {
  '1y': { months: 12, label: '1Y' },
  '3y': { months: 36, label: '3Y' },
  '5y': { months: 60, label: '5Y' },
};

const LEADERBOARD_LIMIT = 10;

// Assumed annual risk-free rate (%) used by Sharpe/Sortino ratio
// calculations — approximates the Indian 91-day T-Bill / repo rate.
// There's no free live feed for this wired up, so it's a fixed,
// env-overridable constant rather than a fabricated "live" number.
const RISK_FREE_RATE_PCT = Number(process.env.RISK_FREE_RATE_PCT ?? 6.5);

// Category-specific benchmarks (Section 6.4/doc-extension gap: Mid Cap and
// Small Cap funds are more fairly measured against a benchmark of similar
// companies than against Nifty 50's large-cap-heavy index). Verified both
// tickers resolve on Yahoo Finance's chart API with several years of daily
// history before wiring this up. Nifty 50 stays the default/always-on
// benchmark everywhere else in the app — this is additive, not a
// replacement.
const CATEGORY_BENCHMARKS = {
  'Mid Cap': { ticker: 'NIFTYMIDCAP150.NS', label: 'Nifty Midcap 150' },
  'Small Cap': { ticker: 'NIFTYSMLCAP250.NS', label: 'Nifty Smallcap 250' },
};

// Test Portfolio scenario simulator (analytics/scenarioEngine.js). Nobody
// can predict actual future market returns — these three cases are
// percentile cutoffs drawn from the real historical distribution of
// rolling 3-year annualized Nifty 50 returns over the trailing lookback
// window, not a forecast. "Rise" = a historically-good-but-real 3Y stretch
// (75th percentile), "Flat" = the historical median, "Correction" = a
// historically-bad-but-real 3Y stretch (10th percentile) — e.g. a window
// that includes a real drawdown period, not a fabricated worst case.
const SCENARIO_LOOKBACK_YEARS = 10;
const SCENARIO_PERCENTILES = { rise: 75, flat: 50, correction: 10 };
const SCENARIO_HORIZONS_MONTHS = { '6m': 6, '1y': 12, '3y': 36 };

module.exports = {
  CATEGORIES,
  DEFAULT_TRACKING_WEIGHTS,
  PERIOD_DEFINITIONS,
  DEFAULT_PERIOD,
  INGESTION_WINDOW_MONTHS,
  ROLLING_WINDOW_DEFINITIONS,
  LEADERBOARD_LIMIT,
  RISK_FREE_RATE_PCT,
  CATEGORY_BENCHMARKS,
  SCENARIO_LOOKBACK_YEARS,
  SCENARIO_PERCENTILES,
  SCENARIO_HORIZONS_MONTHS,
};
