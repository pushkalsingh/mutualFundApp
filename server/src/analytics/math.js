function pctReturn(navStart, navEnd) {
  return ((navEnd - navStart) / navStart) * 100;
}

function normalizeSeries(values, baseValue) {
  return values.map((v) => (v / baseValue) * 100);
}

// Simple (non-log) daily returns: r[i] = v[i]/v[i-1] - 1
function dailyReturns(values) {
  const returns = [];
  for (let i = 1; i < values.length; i += 1) {
    returns.push(values[i] / values[i - 1] - 1);
  }
  return returns;
}

function mean(arr) {
  return arr.reduce((sum, v) => sum + v, 0) / arr.length;
}

function stddev(arr) {
  const m = mean(arr);
  const variance = mean(arr.map((v) => (v - m) ** 2));
  return Math.sqrt(variance);
}

function variance(arr) {
  const m = mean(arr);
  return mean(arr.map((v) => (v - m) ** 2));
}

function covariance(a, b) {
  const meanA = mean(a);
  const meanB = mean(b);
  let sum = 0;
  for (let i = 0; i < a.length; i += 1) {
    sum += (a[i] - meanA) * (b[i] - meanB);
  }
  return sum / a.length;
}

function correlation(a, b) {
  const sdA = stddev(a);
  const sdB = stddev(b);
  if (sdA === 0 || sdB === 0) return 0;
  return covariance(a, b) / (sdA * sdB);
}

// Regression beta of `fundReturns` against `niftyReturns` reduces to
// cov(fund, nifty) / var(nifty) for a single-factor OLS regression.
function regressionBeta(fundReturns, niftyReturns) {
  const niftyVariance = variance(niftyReturns);
  if (niftyVariance === 0) return 0;
  return covariance(fundReturns, niftyReturns) / niftyVariance;
}

function trackingErrorStat(fundReturns, niftyReturns) {
  const diffs = fundReturns.map((r, i) => r - niftyReturns[i]);
  return stddev(diffs);
}

// Tracking Score (Section 5.3): w1*correlation - w2*trackingError - w3*|beta-1|
function trackingScore({ correlation: r, trackingError, beta }, weights) {
  return weights.w1 * r - weights.w2 * trackingError - weights.w3 * Math.abs(beta - 1);
}

const TRADING_DAYS_PER_YEAR = 252;

// Sharpe Ratio: excess annualized return per unit of total (annualized)
// volatility. `dailyReturns` are simple daily returns (see dailyReturns()
// above); `riskFreePct` is an annual rate expressed as e.g. 6.5 for 6.5%.
function sharpeRatio(dailyReturnsArr, riskFreePct) {
  if (dailyReturnsArr.length < 2) return null;
  const annualizedReturn = mean(dailyReturnsArr) * TRADING_DAYS_PER_YEAR;
  const annualizedVol = stddev(dailyReturnsArr) * Math.sqrt(TRADING_DAYS_PER_YEAR);
  if (annualizedVol === 0) return null;
  return (annualizedReturn - riskFreePct / 100) / annualizedVol;
}

// Sortino Ratio: same idea as Sharpe but penalizes only downside deviation
// (returns below 0), not total volatility — a fund that's volatile only on
// the upside isn't "risky" in the Sortino sense.
function sortinoRatio(dailyReturnsArr, riskFreePct) {
  if (dailyReturnsArr.length < 2) return null;
  const annualizedReturn = mean(dailyReturnsArr) * TRADING_DAYS_PER_YEAR;
  const downsideSquares = dailyReturnsArr.map((r) => (r < 0 ? r ** 2 : 0));
  const downsideDeviation = Math.sqrt(mean(downsideSquares)) * Math.sqrt(TRADING_DAYS_PER_YEAR);
  if (downsideDeviation === 0) return null;
  return (annualizedReturn - riskFreePct / 100) / downsideDeviation;
}

// Maximum Drawdown: largest peak-to-trough decline over the series, as a
// negative percentage. Also returns the peak/trough indices so callers
// (e.g. recoveryDays below) can locate them in the original series.
function maxDrawdown(values) {
  let peak = values[0];
  let peakIdx = 0;
  let worstDrawdown = 0;
  let worstPeakIdx = 0;
  let worstTroughIdx = 0;
  for (let i = 1; i < values.length; i += 1) {
    if (values[i] > peak) {
      peak = values[i];
      peakIdx = i;
    }
    const drawdown = (values[i] - peak) / peak;
    if (drawdown < worstDrawdown) {
      worstDrawdown = drawdown;
      worstPeakIdx = peakIdx;
      worstTroughIdx = i;
    }
  }
  return { maxDrawdownPct: worstDrawdown * 100, peakIdx: worstPeakIdx, troughIdx: worstTroughIdx };
}

// Recovery Time: trading days from the max-drawdown trough until the series
// first regains its pre-drawdown peak value. Returns null if it hasn't
// recovered by the end of the series yet (still underwater).
function recoveryDays(values, peakIdx, troughIdx) {
  const peakValue = values[peakIdx];
  for (let i = troughIdx + 1; i < values.length; i += 1) {
    if (values[i] >= peakValue) {
      return i - troughIdx;
    }
  }
  return null;
}

// Upside/Downside Capture: what % of the benchmark's average gain (on days
// it rose) or average loss (on days it fell) the fund captured. >100% on
// upside is good (captures more than the market's gains); <100% on
// downside is good (loses less than the market on down days).
function captureRatios(fundReturns, benchmarkReturns) {
  const upFund = [];
  const upBench = [];
  const downFund = [];
  const downBench = [];
  for (let i = 0; i < benchmarkReturns.length; i += 1) {
    if (benchmarkReturns[i] > 0) {
      upFund.push(fundReturns[i]);
      upBench.push(benchmarkReturns[i]);
    } else if (benchmarkReturns[i] < 0) {
      downFund.push(fundReturns[i]);
      downBench.push(benchmarkReturns[i]);
    }
  }
  const upsideCapturePct = upBench.length > 0 && mean(upBench) !== 0 ? (mean(upFund) / mean(upBench)) * 100 : null;
  const downsideCapturePct =
    downBench.length > 0 && mean(downBench) !== 0 ? (mean(downFund) / mean(downBench)) * 100 : null;
  return { upsideCapturePct, downsideCapturePct };
}

// Linear-interpolation percentile (same convention as Excel's PERCENTILE.INC
// / numpy's default) — used by the scenario engine to turn a distribution
// of historical rolling returns into "rise/flat/correction" cutoffs.
function percentile(arr, p) {
  const sorted = [...arr].sort((a, b) => a - b);
  if (sorted.length === 1) return sorted[0];
  const index = (p / 100) * (sorted.length - 1);
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  if (lower === upper) return sorted[lower];
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (index - lower);
}

module.exports = {
  pctReturn,
  normalizeSeries,
  dailyReturns,
  mean,
  stddev,
  variance,
  covariance,
  correlation,
  regressionBeta,
  trackingErrorStat,
  trackingScore,
  sharpeRatio,
  sortinoRatio,
  maxDrawdown,
  recoveryDays,
  captureRatios,
  percentile,
  TRADING_DAYS_PER_YEAR,
};
