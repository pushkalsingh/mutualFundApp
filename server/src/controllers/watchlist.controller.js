const watchlistService = require('../services/watchlistService');

async function list(req, res, next) {
  try {
    const result = await watchlistService.listWatchlist(req.user.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function add(req, res, next) {
  try {
    const { schemeCode } = req.body ?? {};
    const result = await watchlistService.addToWatchlist(req.user.id, schemeCode);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    await watchlistService.removeFromWatchlist(req.user.id, req.params.schemeCode);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

module.exports = { list, add, remove };
