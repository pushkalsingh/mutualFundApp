const leaderboardService = require('../services/leaderboardService');

function makeHandler(kind) {
  return async function handler(req, res, next) {
    try {
      const minAumCr = req.query.minAum != null && req.query.minAum !== '' ? Number(req.query.minAum) : undefined;
      const result = await leaderboardService.getLeaderboard(kind, {
        periodQuery: req.query.period,
        category: req.query.category,
        minAumCr,
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  };
}

module.exports = {
  getCorrected: makeHandler('corrected'),
  getRisen: makeHandler('risen'),
  getFollowingMarket: makeHandler('following-market'),
};
