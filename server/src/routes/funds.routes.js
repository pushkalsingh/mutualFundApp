const express = require('express');
const controller = require('../controllers/funds.controller');

const router = express.Router();

router.get('/search', controller.searchFunds);
router.get('/overlap', controller.getOverlap);
router.get('/:schemeCode/comparison', controller.getComparison);
router.get('/:schemeCode/stats', controller.getStats);
router.get('/:schemeCode/holdings', controller.getHoldings);
router.get('/:schemeCode/rolling-returns', controller.getRollingReturns);
router.get('/:schemeCode/sip-simulator', controller.getSipSimulation);
router.get('/:schemeCode/allocation', controller.getAllocation);
router.get('/:schemeCode/aum-trend', controller.getAumTrend);

module.exports = router;
