const math = require('./math');

describe('pctReturn', () => {
  it('computes simple percentage return', () => {
    expect(math.pctReturn(100, 110)).toBeCloseTo(10);
    expect(math.pctReturn(100, 90)).toBeCloseTo(-10);
  });
});

describe('normalizeSeries', () => {
  it('rebases a series to 100 at the given base value', () => {
    expect(math.normalizeSeries([50, 100, 150], 50)).toEqual([100, 200, 300]);
  });
});

describe('dailyReturns', () => {
  it('computes simple period-over-period returns', () => {
    const returns = math.dailyReturns([100, 110, 99]);
    expect(returns[0]).toBeCloseTo(0.1);
    expect(returns[1]).toBeCloseTo(-0.1, 5);
  });
});

describe('mean/stddev/variance', () => {
  it('computes mean correctly', () => {
    expect(math.mean([1, 2, 3, 4])).toBe(2.5);
  });

  it('computes population stddev correctly', () => {
    // [2,4,4,4,5,5,7,9] has population stddev of 2
    expect(math.stddev([2, 4, 4, 4, 5, 5, 7, 9])).toBeCloseTo(2);
  });

  it('variance is stddev squared', () => {
    const arr = [1, 2, 3, 4, 5];
    expect(math.variance(arr)).toBeCloseTo(math.stddev(arr) ** 2);
  });
});

describe('correlation', () => {
  it('is 1 for perfectly correlated series', () => {
    expect(math.correlation([1, 2, 3, 4], [2, 4, 6, 8])).toBeCloseTo(1);
  });

  it('is -1 for perfectly inversely correlated series', () => {
    expect(math.correlation([1, 2, 3, 4], [8, 6, 4, 2])).toBeCloseTo(-1);
  });

  it('is 0 when either series has no variance', () => {
    expect(math.correlation([1, 1, 1], [1, 2, 3])).toBe(0);
  });
});

describe('regressionBeta', () => {
  it('is 1 when fund tracks the benchmark 1:1', () => {
    const niftyReturns = [0.01, -0.02, 0.03, 0.005];
    expect(math.regressionBeta(niftyReturns, niftyReturns)).toBeCloseTo(1);
  });

  it('is 2 when fund moves exactly 2x the benchmark', () => {
    const niftyReturns = [0.01, -0.02, 0.03, 0.005];
    const fundReturns = niftyReturns.map((r) => r * 2);
    expect(math.regressionBeta(fundReturns, niftyReturns)).toBeCloseTo(2);
  });
});

describe('trackingScore', () => {
  it('matches the doc formula: w1*correlation - w2*trackingError - w3*|beta-1|', () => {
    const weights = { w1: 0.5, w2: 0.3, w3: 0.2 };
    const score = math.trackingScore({ correlation: 0.9, trackingError: 0.02, beta: 1.1 }, weights);
    expect(score).toBeCloseTo(0.5 * 0.9 - 0.3 * 0.02 - 0.2 * 0.1);
  });
});

describe('sharpeRatio / sortinoRatio', () => {
  it('returns null for fewer than 2 returns', () => {
    expect(math.sharpeRatio([0.001], 6.5)).toBeNull();
    expect(math.sortinoRatio([0.001], 6.5)).toBeNull();
  });

  it('is positive when annualized return comfortably exceeds the risk-free rate', () => {
    const dailyReturns = Array(252).fill(0.002); // ~50%+ annualized
    expect(math.sharpeRatio(dailyReturns, 6.5)).toBeGreaterThan(0);
  });

  it('sortino ignores upside volatility entirely (only downside counts)', () => {
    const allUp = Array(100).fill(0.01);
    // stddev-based Sharpe would be finite here too, but Sortino's downside
    // deviation is exactly zero when there are no down days at all.
    expect(math.sortinoRatio(allUp, 6.5)).toBeNull();
  });
});

describe('maxDrawdown', () => {
  it('finds the correct peak-to-trough decline', () => {
    // peak at index 2 (120), trough at index 4 (90) => -25%
    const { maxDrawdownPct, peakIdx, troughIdx } = math.maxDrawdown([100, 110, 120, 100, 90, 95]);
    expect(maxDrawdownPct).toBeCloseTo(-25);
    expect(peakIdx).toBe(2);
    expect(troughIdx).toBe(4);
  });

  it('is 0 for a monotonically increasing series', () => {
    const { maxDrawdownPct } = math.maxDrawdown([100, 105, 110, 120]);
    expect(maxDrawdownPct).toBe(0);
  });
});

describe('recoveryDays', () => {
  it('counts trading days from trough back to the pre-drawdown peak', () => {
    const values = [100, 120, 90, 95, 110, 121];
    const { peakIdx, troughIdx } = math.maxDrawdown(values);
    expect(math.recoveryDays(values, peakIdx, troughIdx)).toBe(3); // index 2 -> index 5
  });

  it('returns null when the series never regains its peak', () => {
    const values = [100, 120, 90, 95];
    const { peakIdx, troughIdx } = math.maxDrawdown(values);
    expect(math.recoveryDays(values, peakIdx, troughIdx)).toBeNull();
  });
});

describe('percentile', () => {
  it('matches the linear-interpolation convention (Excel PERCENTILE.INC-style)', () => {
    const values = [10, 20, 30, 40, 50];
    expect(math.percentile(values, 0)).toBe(10);
    expect(math.percentile(values, 100)).toBe(50);
    expect(math.percentile(values, 50)).toBe(30);
  });

  it('interpolates between two values when the percentile falls between them', () => {
    // index = 0.5 * 3 = 1.5 -> halfway between values[1]=20 and values[2]=30
    expect(math.percentile([10, 20, 30, 40], 50)).toBeCloseTo(25);
  });

  it('is order-independent (sorts internally)', () => {
    expect(math.percentile([50, 10, 30, 40, 20], 50)).toBe(30);
  });

  it('handles a single-value array', () => {
    expect(math.percentile([42], 75)).toBe(42);
  });
});

describe('captureRatios', () => {
  it('computes upside/downside capture relative to benchmark up/down days', () => {
    // Benchmark up on days 0,2; down on days 1,3. Fund captures 2x on both.
    const fundReturns = [0.02, -0.04, 0.06, -0.08];
    const benchmarkReturns = [0.01, -0.02, 0.03, -0.04];
    const { upsideCapturePct, downsideCapturePct } = math.captureRatios(fundReturns, benchmarkReturns);
    expect(upsideCapturePct).toBeCloseTo(200);
    expect(downsideCapturePct).toBeCloseTo(200);
  });

  it('returns null capture when there are no up (or down) days to measure', () => {
    const { upsideCapturePct } = math.captureRatios([0.01, 0.01], [-0.01, -0.01]);
    expect(upsideCapturePct).toBeNull();
  });
});
