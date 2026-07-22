const TestPortfolio = require('../models/TestPortfolio');
const SchemeMaster = require('../models/SchemeMaster');
const HttpError = require('../utils/httpError');
const { getNiftyScenarioReturns, projectHoldings } = require('../analytics/scenarioEngine');

async function resolveHoldings(rawHoldings) {
  if (!Array.isArray(rawHoldings) || rawHoldings.length === 0) {
    throw new HttpError(400, 'A test portfolio needs at least one fund.');
  }
  const schemeCodes = rawHoldings.map((h) => Number(h.schemeCode));
  const schemes = await SchemeMaster.find({ schemeCode: { $in: schemeCodes } }).lean();
  const schemeByCode = new Map(schemes.map((s) => [s.schemeCode, s]));

  return rawHoldings.map((h) => {
    const amount = Number(h.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new HttpError(400, 'Each fund needs a positive amount.');
    }
    const scheme = schemeByCode.get(Number(h.schemeCode));
    if (!scheme) {
      throw new HttpError(404, `Unknown scheme code ${h.schemeCode}.`);
    }
    return { schemeCode: scheme.schemeCode, schemeName: scheme.schemeName, amount };
  });
}

async function createTestPortfolio(userId, { name, holdings }) {
  const trimmedName = String(name ?? '').trim();
  if (!trimmedName) {
    throw new HttpError(400, 'Give this test portfolio a name.');
  }
  const resolvedHoldings = await resolveHoldings(holdings);
  return TestPortfolio.create({ userId, name: trimmedName, holdings: resolvedHoldings });
}

async function listTestPortfolios(userId) {
  return TestPortfolio.find({ userId }).sort({ updatedAt: -1 }).lean();
}

async function getTestPortfolio(userId, id) {
  const doc = await TestPortfolio.findOne({ _id: id, userId }).lean();
  if (!doc) {
    throw new HttpError(404, 'Test portfolio not found.');
  }
  return doc;
}

async function updateTestPortfolio(userId, id, { name, holdings }) {
  const doc = await TestPortfolio.findOne({ _id: id, userId });
  if (!doc) {
    throw new HttpError(404, 'Test portfolio not found.');
  }
  if (name != null) {
    const trimmedName = String(name).trim();
    if (!trimmedName) {
      throw new HttpError(400, 'Give this test portfolio a name.');
    }
    doc.name = trimmedName;
  }
  if (holdings != null) {
    doc.holdings = await resolveHoldings(holdings);
  }
  await doc.save();
  return doc;
}

async function removeTestPortfolio(userId, id) {
  const result = await TestPortfolio.deleteOne({ _id: id, userId });
  if (result.deletedCount === 0) {
    throw new HttpError(404, 'Test portfolio not found.');
  }
}

// The scenario simulator: derives rise/flat/correction Nifty 50 scenarios
// from 10 years of real rolling 3-year returns, then projects this test
// portfolio's funds forward under each scenario at 6M/1Y/3Y horizons using
// each fund's own historical alpha/beta. Explicitly a historical-pattern
// projection, not a forecast — see the disclaimer text shipped alongside
// this in the API response and the UI.
async function predictTestPortfolio(userId, id) {
  const doc = await getTestPortfolio(userId, id);
  const niftyScenarioData = await getNiftyScenarioReturns();
  if (!niftyScenarioData) {
    return { available: false, reason: 'insufficient_benchmark_history' };
  }
  const projection = await projectHoldings(doc.holdings, niftyScenarioData.scenarios);
  return {
    available: true,
    testPortfolioId: doc._id,
    name: doc.name,
    niftyScenarios: {
      lookbackYears: niftyScenarioData.lookbackYears,
      sampleCount: niftyScenarioData.sampleCount,
      annualizedReturnPct: niftyScenarioData.scenarios,
    },
    ...projection,
  };
}

module.exports = {
  createTestPortfolio,
  listTestPortfolios,
  getTestPortfolio,
  updateTestPortfolio,
  removeTestPortfolio,
  predictTestPortfolio,
};
