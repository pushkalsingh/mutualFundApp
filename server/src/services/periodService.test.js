const { resolvePeriod, listPeriods, listRollingWindows } = require('./periodService');

describe('resolvePeriod', () => {
  const analysisDate = new Date('2026-07-22T00:00:00.000Z');

  it('resolves each supported period key to the right month offset', () => {
    expect(resolvePeriod('1m', analysisDate).label).toBe('1M');
    expect(resolvePeriod('3m', analysisDate).label).toBe('3M');
    expect(resolvePeriod('6m', analysisDate).label).toBe('6M');
    expect(resolvePeriod('1y', analysisDate).label).toBe('1Y');
  });

  it('is case-insensitive on the period key', () => {
    expect(resolvePeriod('1Y', analysisDate).label).toBe('1Y');
    expect(resolvePeriod('6M', analysisDate).label).toBe('6M');
  });

  it('defaults to 6m when no period is given', () => {
    expect(resolvePeriod(undefined, analysisDate).label).toBe('6M');
  });

  it('sets endDate to the analysis date and startDate before it', () => {
    const { startDate, endDate } = resolvePeriod('1y', analysisDate);
    expect(endDate.getTime()).toBe(analysisDate.getTime());
    expect(startDate.getTime()).toBeLessThan(endDate.getTime());
    // ~1 year back
    const daysBetween = (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24);
    expect(daysBetween).toBeGreaterThan(360);
    expect(daysBetween).toBeLessThan(370);
  });

  it('throws on an unsupported period key', () => {
    expect(() => resolvePeriod('10y', analysisDate)).toThrow(/Unsupported period/);
  });
});

describe('listPeriods', () => {
  it('returns all four supported periods with key+label', () => {
    const periods = listPeriods();
    expect(periods).toEqual(
      expect.arrayContaining([
        { key: '1m', label: '1M' },
        { key: '3m', label: '3M' },
        { key: '6m', label: '6M' },
        { key: '1y', label: '1Y' },
      ]),
    );
  });
});

describe('listRollingWindows', () => {
  it('returns the three rolling-return windows', () => {
    const windows = listRollingWindows();
    expect(windows).toEqual(
      expect.arrayContaining([
        { key: '1y', label: '1Y' },
        { key: '3y', label: '3Y' },
        { key: '5y', label: '5Y' },
      ]),
    );
  });
});
