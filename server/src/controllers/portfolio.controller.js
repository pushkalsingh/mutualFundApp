const portfolioService = require('../services/portfolioService');

async function list(req, res, next) {
  try {
    const result = await portfolioService.listHoldings(req.user.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function add(req, res, next) {
  try {
    const { schemeCode, investedAmount, purchaseDate } = req.body ?? {};
    const result = await portfolioService.addHolding({
      userId: req.user.id,
      schemeCode,
      investedAmount,
      purchaseDate,
    });
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

async function addSip(req, res, next) {
  try {
    const { schemeCode, sipAmount, startDate, endDate, dayOfMonth } = req.body ?? {};
    const result = await portfolioService.addSipHoldings({
      userId: req.user.id,
      schemeCode,
      sipAmount,
      startDate,
      endDate,
      dayOfMonth,
    });
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    await portfolioService.removeHolding(req.user.id, req.params.holdingId);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

async function xirr(req, res, next) {
  try {
    const result = await portfolioService.getPortfolioXirr(req.user.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function history(req, res, next) {
  try {
    const result = await portfolioService.getPortfolioHistory(req.user.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function allocation(req, res, next) {
  try {
    const result = await portfolioService.getPortfolioAllocation(req.user.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

module.exports = { list, add, addSip, remove, xirr, history, allocation };
