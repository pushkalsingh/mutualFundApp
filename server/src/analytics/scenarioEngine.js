const NiftyHistory = require('../models/NiftyHistory');
const FundAnalyticsSnapshot = require('../models/FundAnalyticsSnapshot');
const { addMonths, subtractMonths, findFirstOnOrAfter } = require('../utils/dateUtils');
const {
  SCENARIO_LOOKBACK_YEARS,
  SCENARIO_PERCENTILES,
  SCENARIO_HORIZONS_MONTHS,
} = require('../config/constants');
const math = require('./math');

const ROLLING_WINDOW_MONTHS = 36; // 3-year rolling window, matches the "next 3 years" ask
const STRIDE = 5; // ~weekly, same density as rollingReturnsService.js

// Sweeps rolling 3-year annualized Nifty 50 returns across the trailing
// `SCENARIO_LOOKBACK_YEARS` of real history and reads off percentile
// cutoffs for the three scenarios. This is the same "rolling returns"
// technique as rollingReturnsService.js, applied to the benchmark itself
// rather than to one fund.
async function getNiftyScenarioReturns() {
  const latest = await NiftyHistory.findOne().sort({ tradeDate: -1 }).lean();
  if (!latest) return null;
  const lookbackStart = subtractMonths(latest.tradeDate, SCENARIO_LOOKBACK_YEARS * 12);

  const niftyPoints = await NiftyHistory.find({ tradeDate: { $gte: lookbackStart } }).sort({ tradeDate: 1 }).lean();

  const rollingReturns = [];
  for (let i = 0; i < niftyPoints.length; i += STRIDE) {
    const startPoint = niftyPoints[i];
    const targetEnd = addMonths(startPoint.tradeDate, ROLLING_WINDOW_MONTHS);
    const endPoint = findFirstOnOrAfter(niftyPoints, targetEnd, 'tradeDate');
    if (!endPoint) break;
    const annualizedPct = ((endPoint.closingValue / startPoint.closingValue) ** (1 / 3) - 1) * 100;
    rollingReturns.push(annualizedPct);
  }

  if (rollingReturns.length < 10) {
    return null; // not enough real history yet for a meaningful distribution
  }

  return {
    sampleCount: rollingReturns.length,
    lookbackYears: SCENARIO_LOOKBACK_YEARS,
    scenarios: {
      rise: math.percentile(rollingReturns, SCENARIO_PERCENTILES.rise),
      flat: math.percentile(rollingReturns, SCENARIO_PERCENTILES.flat),
      correction: math.percentile(rollingReturns, SCENARIO_PERCENTILES.correction),
    },
  };
}

// CAPM-style projection: a fund's expected annual return under a given
// Nifty scenario = its own historical alpha (1Y period, real, from the
// nightly analytics snapshot) + its historical beta * the scenario's
// annualized Nifty return.
function projectFundAnnualReturn(alpha, beta, niftyScenarioReturnPct) {
  return alpha + beta * niftyScenarioReturnPct;
}

// Compounds a starting amount forward at a fixed annual rate — the same
// formula used by the SIP-free "future value" calculators elsewhere in
// this app (e.g. calculators.component.ts's TER impact tool).
function compoundValue(amount, annualReturnPct, years) {
  return amount * (1 + annualReturnPct / 100) ** years;
}

// Funds with no 1Y snapshot yet (too new) fall back to beta=1/alpha=0
// ("assume it moves like the market"), flagged via `usedFallback` so the
// caller can be upfront about the caveat.
async function projectHoldings(holdings, niftyScenarios) {
  const schemeCodes = holdings.map((h) => h.schemeCode);
  const snapshots = await FundAnalyticsSnapshot.find({ schemeCode: { $in: schemeCodes }, period: '1Y' }).lean();
  const snapshotByCode = new Map(snapshots.map((s) => [s.schemeCode, s]));

  const scenarioKeys = Object.keys(niftyScenarios);
  const horizonKeys = Object.keys(SCENARIO_HORIZONS_MONTHS);

  const perHolding = holdings.map((h) => {
    const snapshot = snapshotByCode.get(h.schemeCode);
    const beta = snapshot?.beta ?? 1;
    const alpha = snapshot?.alpha ?? 0;
    const usedFallback = !snapshot;

    const byScenario = {};
    for (const scenarioKey of scenarioKeys) {
      const fundAnnualReturnPct = projectFundAnnualReturn(alpha, beta, niftyScenarios[scenarioKey]);
      const byHorizon = {};
      for (const horizonKey of horizonKeys) {
        const years = SCENARIO_HORIZONS_MONTHS[horizonKey] / 12;
        const projectedValue = compoundValue(h.amount, fundAnnualReturnPct, years);
        byHorizon[horizonKey] = { projectedValue, gainLoss: projectedValue - h.amount };
      }
      byScenario[scenarioKey] = { fundAnnualReturnPct, byHorizon };
    }

    return {
      schemeCode: h.schemeCode,
      schemeName: h.schemeName,
      amount: h.amount,
      beta,
      alpha,
      usedFallback,
      byScenario,
    };
  });

  const totalInvested = holdings.reduce((sum, h) => sum + h.amount, 0);
  const portfolioByScenario = {};
  for (const scenarioKey of scenarioKeys) {
    const byHorizon = {};
    for (const horizonKey of horizonKeys) {
      const projectedValue = perHolding.reduce((sum, h) => sum + h.byScenario[scenarioKey].byHorizon[horizonKey].projectedValue, 0);
      byHorizon[horizonKey] = {
        projectedValue,
        gainLoss: projectedValue - totalInvested,
        gainLossPct: totalInvested > 0 ? ((projectedValue - totalInvested) / totalInvested) * 100 : 0,
      };
    }
    portfolioByScenario[scenarioKey] = { byHorizon };
  }

  return { totalInvested, holdings: perHolding, portfolio: portfolioByScenario };
}

module.exports = { getNiftyScenarioReturns, projectHoldings, projectFundAnnualReturn, compoundValue };
