const express = require('express');
const controller = require('../controllers/portfolio.controller');
const requireAuth = require('../middleware/requireAuth');

const router = express.Router();

router.use(requireAuth);
router.get('/', controller.list);
router.post('/', controller.add);
router.post('/sip', controller.addSip);
router.get('/xirr', controller.xirr);
router.get('/history', controller.history);
router.get('/allocation', controller.allocation);
router.delete('/:holdingId', controller.remove);

module.exports = router;
