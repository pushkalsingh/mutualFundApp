const express = require('express');
const controller = require('../controllers/benchmark.controller');

const router = express.Router();

router.get('/nifty50', controller.getNifty50);

module.exports = router;
