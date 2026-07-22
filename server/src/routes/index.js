const express = require('express');
const fundsRoutes = require('./funds.routes');
const leaderboardRoutes = require('./leaderboard.routes');
const benchmarkRoutes = require('./benchmark.routes');
const authRoutes = require('./auth.routes');
const portfolioRoutes = require('./portfolio.routes');
const watchlistRoutes = require('./watchlist.routes');
const alertRoutes = require('./alert.routes');
const testPortfolioRoutes = require('./testPortfolio.routes');
const metaService = require('../services/metaService');
const partnerService = require('../services/partnerService');
const periodService = require('../services/periodService');

const router = express.Router();

router.get('/health', (req, res) => res.json({ status: 'ok' }));
router.get('/partner', (req, res) => res.json(partnerService.getPartnerConfig()));
router.get('/periods', (req, res) => res.json(periodService.listPeriods()));
router.get('/rolling-windows', (req, res) => res.json(periodService.listRollingWindows()));
router.get('/meta', async (req, res, next) => {
  try {
    res.json(await metaService.getIngestionMeta());
  } catch (err) {
    next(err);
  }
});
router.post('/meta/refresh', (req, res, next) => {
  try {
    metaService.triggerRefresh();
    res.status(202).json({ status: 'started' });
  } catch (err) {
    next(err);
  }
});
router.use('/funds', fundsRoutes);
router.use('/leaderboard', leaderboardRoutes);
router.use('/benchmark', benchmarkRoutes);
router.use('/auth', authRoutes);
router.use('/portfolio', portfolioRoutes);
router.use('/watchlist', watchlistRoutes);
router.use('/alerts', alertRoutes);
router.use('/test-portfolios', testPortfolioRoutes);

module.exports = router;
