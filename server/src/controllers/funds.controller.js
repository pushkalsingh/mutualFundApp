const fundService = require('../services/fundService');
const holdingsService = require('../services/holdingsService');
const rollingReturnsService = require('../services/rollingReturnsService');
const sipSimulatorService = require('../services/sipSimulatorService');
const portfolioForensicsService = require('../services/portfolioForensicsService');
const aumTrendService = require('../services/aumTrendService');
const { subtractMonths } = require('../utils/dateUtils');
const HttpError = require('../utils/httpError');

async function searchFunds(req, res, next) {
  try {
    const results = await fundService.search(req.query.q);
    res.json(results);
  } catch (err) {
    next(err);
  }
}

async function getComparison(req, res, next) {
  try {
    const schemeCode = Number(req.params.schemeCode);
    const result = await fundService.getComparisonSeries(schemeCode, req.query.period);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function getStats(req, res, next) {
  try {
    const schemeCode = Number(req.params.schemeCode);
    const result = await fundService.getStats(schemeCode, req.query.period);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function getHoldings(req, res, next) {
  try {
    const schemeCode = Number(req.params.schemeCode);
    const result = await holdingsService.getHoldings(schemeCode);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function getRollingReturns(req, res, next) {
  try {
    const schemeCode = Number(req.params.schemeCode);
    const result = await rollingReturnsService.getRollingReturns(schemeCode, req.query.window ?? '3y');
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function getSipSimulation(req, res, next) {
  try {
    const schemeCode = Number(req.params.schemeCode);
    const amount = Number(req.query.amount ?? 5000);
    const dayOfMonth = req.query.dayOfMonth ? Number(req.query.dayOfMonth) : 1;
    const endDate = req.query.endDate ? new Date(req.query.endDate) : new Date();
    const startDate = req.query.startDate ? new Date(req.query.startDate) : subtractMonths(endDate, 60);
    if (Number.isNaN(endDate.getTime()) || Number.isNaN(startDate.getTime())) {
      throw new HttpError(400, 'Invalid startDate/endDate');
    }
    const result = await sipSimulatorService.simulateSip(schemeCode, { amount, startDate, endDate, dayOfMonth });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function getOverlap(req, res, next) {
  try {
    const codes = String(req.query.codes ?? '')
      .split(',')
      .map(Number)
      .filter((n) => Number.isFinite(n) && n > 0);
    const result = await portfolioForensicsService.getOverlapMatrix(codes);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function getAllocation(req, res, next) {
  try {
    const schemeCode = Number(req.params.schemeCode);
    const result = await portfolioForensicsService.getAllocationBreakdown(schemeCode);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function getAumTrend(req, res, next) {
  try {
    const schemeCode = Number(req.params.schemeCode);
    const result = await aumTrendService.getAumTrend(schemeCode);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  searchFunds,
  getComparison,
  getStats,
  getHoldings,
  getRollingReturns,
  getSipSimulation,
  getOverlap,
  getAllocation,
  getAumTrend,
};
