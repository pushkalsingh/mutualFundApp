const benchmarkService = require('../services/benchmarkService');

async function getNifty50(req, res, next) {
  try {
    const result = await benchmarkService.getNiftySeries(req.query.period);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

module.exports = { getNifty50 };
