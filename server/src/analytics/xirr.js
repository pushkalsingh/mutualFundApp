// Newton's-method XIRR solver — there's no closed-form solution for
// irregular/multi-cash-flow IRR, so this iterates like every other
// XIRR implementation (Excel's XIRR, financial libraries, etc.) does.
// `cashFlows`: [{ date: Date, amount: number }], negative = outflow
// (money invested), positive = inflow (final redemption value). Returns
// the annualized rate as a fraction (0.145 = 14.5%), or null if it
// doesn't converge.
function xirr(cashFlows, guess = 0.1) {
  if (cashFlows.length < 2) return null;
  const firstDate = cashFlows[0].date;
  const yearsFromStart = (d) => (d.getTime() - firstDate.getTime()) / (1000 * 60 * 60 * 24 * 365);

  function npv(rate) {
    return cashFlows.reduce((sum, cf) => sum + cf.amount / (1 + rate) ** yearsFromStart(cf.date), 0);
  }
  function npvDerivative(rate) {
    return cashFlows.reduce((sum, cf) => {
      const t = yearsFromStart(cf.date);
      if (t === 0) return sum;
      return sum - (t * cf.amount) / (1 + rate) ** (t + 1);
    }, 0);
  }

  let rate = guess;
  for (let i = 0; i < 100; i += 1) {
    const f = npv(rate);
    const fPrime = npvDerivative(rate);
    if (Math.abs(fPrime) < 1e-10) break;
    const nextRate = rate - f / fPrime;
    if (!Number.isFinite(nextRate) || nextRate <= -0.999999) break;
    if (Math.abs(nextRate - rate) < 1e-7) return nextRate;
    rate = nextRate;
  }
  return Number.isFinite(rate) && Math.abs(npv(rate)) < 1 ? rate : null;
}

module.exports = { xirr };
