const express = require('express');
const controller = require('../controllers/leaderboard.controller');

const router = express.Router();

router.get('/corrected', controller.getCorrected);
router.get('/risen', controller.getRisen);
router.get('/following-market', controller.getFollowingMarket);

module.exports = router;
