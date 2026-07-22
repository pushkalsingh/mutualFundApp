const { xirr } = require('./xirr');

describe('xirr', () => {
  it('returns null for fewer than 2 cash flows', () => {
    expect(xirr([{ date: new Date('2024-01-01'), amount: -1000 }])).toBeNull();
  });

  it('solves a simple single-investment case to the known annualized rate', () => {
    // Invest 1000, get back 1100 exactly one year later => 10% annualized.
    const cashFlows = [
      { date: new Date('2024-01-01'), amount: -1000 },
      { date: new Date('2025-01-01'), amount: 1100 },
    ];
    const rate = xirr(cashFlows);
    expect(rate).not.toBeNull();
    expect(rate * 100).toBeCloseTo(10, 0);
  });

  it('solves a two-year doubling to ~41.4% (compound growth, not simple 50%/yr)', () => {
    const cashFlows = [
      { date: new Date('2022-01-01'), amount: -1000 },
      { date: new Date('2024-01-01'), amount: 2000 },
    ];
    const rate = xirr(cashFlows);
    expect(rate * 100).toBeCloseTo(41.4, 0);
  });

  it('handles a monthly SIP-style stream of cash flows and returns a plausible rate', () => {
    const cashFlows = [];
    for (let month = 0; month < 12; month += 1) {
      cashFlows.push({ date: new Date(2024, month, 1), amount: -1000 });
    }
    cashFlows.push({ date: new Date(2025, 0, 1), amount: 13000 }); // modest gain over 12 monthly installments
    const rate = xirr(cashFlows);
    expect(rate).not.toBeNull();
    expect(rate).toBeGreaterThan(0);
    expect(rate).toBeLessThan(1); // sanity bound — shouldn't blow up to something absurd
  });

  it('returns a negative rate for a losing investment', () => {
    const cashFlows = [
      { date: new Date('2023-01-01'), amount: -1000 },
      { date: new Date('2024-01-01'), amount: 800 },
    ];
    const rate = xirr(cashFlows);
    expect(rate).toBeLessThan(0);
  });
});
