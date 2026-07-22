const alertService = require('../services/alertService');

async function list(req, res, next) {
  try {
    const result = await alertService.listAlerts(req.user.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function add(req, res, next) {
  try {
    const { schemeCode, metric, period, condition, thresholdValue } = req.body ?? {};
    const result = await alertService.createAlert(req.user.id, { schemeCode, metric, period, condition, thresholdValue });
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    await alertService.removeAlert(req.user.id, req.params.alertId);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

module.exports = { list, add, remove };
