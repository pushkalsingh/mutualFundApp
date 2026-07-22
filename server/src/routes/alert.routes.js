const express = require('express');
const controller = require('../controllers/alert.controller');
const requireAuth = require('../middleware/requireAuth');

const router = express.Router();

router.use(requireAuth);
router.get('/', controller.list);
router.post('/', controller.add);
router.delete('/:alertId', controller.remove);

module.exports = router;
