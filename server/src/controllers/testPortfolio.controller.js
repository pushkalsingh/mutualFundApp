const testPortfolioService = require('../services/testPortfolioService');

async function list(req, res, next) {
  try {
    res.json(await testPortfolioService.listTestPortfolios(req.user.id));
  } catch (err) {
    next(err);
  }
}

async function get(req, res, next) {
  try {
    res.json(await testPortfolioService.getTestPortfolio(req.user.id, req.params.id));
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const { name, holdings } = req.body ?? {};
    const result = await testPortfolioService.createTestPortfolio(req.user.id, { name, holdings });
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const { name, holdings } = req.body ?? {};
    const result = await testPortfolioService.updateTestPortfolio(req.user.id, req.params.id, { name, holdings });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    await testPortfolioService.removeTestPortfolio(req.user.id, req.params.id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

async function predict(req, res, next) {
  try {
    const result = await testPortfolioService.predictTestPortfolio(req.user.id, req.params.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

module.exports = { list, get, create, update, remove, predict };
