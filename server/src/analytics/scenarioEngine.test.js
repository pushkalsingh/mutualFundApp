const { projectFundAnnualReturn, compoundValue } = require('./scenarioEngine');

describe('projectFundAnnualReturn (CAPM-style)', () => {
  it('equals the scenario return when beta=1 and alpha=0 (fund tracks the market exactly)', () => {
    expect(projectFundAnnualReturn(0, 1, 12)).toBe(12);
  });

  it('adds alpha on top of beta-scaled market return', () => {
    expect(projectFundAnnualReturn(3, 1.2, 10)).toBeCloseTo(3 + 1.2 * 10);
  });

  it('scales down for a low-beta (defensive) fund', () => {
    const marketReturn = 20;
    const defensiveReturn = projectFundAnnualReturn(0, 0.5, marketReturn);
    expect(defensiveReturn).toBeCloseTo(10);
    expect(defensiveReturn).toBeLessThan(marketReturn);
  });
});

describe('compoundValue', () => {
  it('returns the principal unchanged at 0% return', () => {
    expect(compoundValue(10000, 0, 3)).toBe(10000);
  });

  it('compounds correctly over multiple years', () => {
    // 10,000 at 10%/yr for 3 years = 10000 * 1.1^3
    expect(compoundValue(10000, 10, 3)).toBeCloseTo(13310);
  });

  it('handles fractional-year horizons (e.g. 6 months = 0.5 years)', () => {
    expect(compoundValue(10000, 20, 0.5)).toBeCloseTo(10000 * Math.sqrt(1.2));
  });

  it('handles negative returns (a correction scenario)', () => {
    expect(compoundValue(10000, -10, 1)).toBeCloseTo(9000);
  });
});
