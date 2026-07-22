const express = require('express');
const controller = require('../controllers/watchlist.controller');
const requireAuth = require('../middleware/requireAuth');

const router = express.Router();

router.use(requireAuth);
router.get('/', controller.list);
router.post('/', controller.add);
router.delete('/:schemeCode', controller.remove);

module.exports = router;
