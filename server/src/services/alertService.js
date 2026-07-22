const AlertThreshold = require('../models/AlertThreshold');
const SchemeMaster = require('../models/SchemeMaster');
const FundAnalyticsSnapshot = require('../models/FundAnalyticsSnapshot');
const NavHistory = require('../models/NavHistory');
const User = require('../models/User');
const HttpError = require('../utils/httpError');
const { sendMail } = require('../utils/mailer');
const logger = require('../utils/logger');

const VALID_METRICS = ['returnPct', 'currentNav'];
const VALID_CONDITIONS = ['above', 'below'];
// Alerts are checked once per daily refresh, so a triggered alert won't
// re-fire again for at least this long even if still past threshold on the
// next check — prevents an email every single day while a fund sits past
// its trigger point.
const RETRIGGER_COOLDOWN_MS = 24 * 60 * 60 * 1000;

async function createAlert(userId, { schemeCode, metric, period, condition, thresholdValue }) {
  if (!VALID_METRICS.includes(metric)) {
    throw new HttpError(400, `metric must be one of: ${VALID_METRICS.join(', ')}`);
  }
  if (!VALID_CONDITIONS.includes(condition)) {
    throw new HttpError(400, `condition must be one of: ${VALID_CONDITIONS.join(', ')}`);
  }
  const value = Number(thresholdValue);
  if (!Number.isFinite(value)) {
    throw new HttpError(400, 'thresholdValue must be a number.');
  }
  const scheme = await SchemeMaster.findOne({ schemeCode: Number(schemeCode) }).lean();
  if (!scheme) {
    throw new HttpError(404, `Unknown scheme code ${schemeCode}.`);
  }
  return AlertThreshold.create({
    userId,
    schemeCode: scheme.schemeCode,
    schemeName: scheme.schemeName,
    metric,
    period: metric === 'returnPct' ? (period || '6M').toUpperCase() : undefined,
    condition,
    thresholdValue: value,
  });
}

async function listAlerts(userId) {
  return AlertThreshold.find({ userId }).sort({ createdAt: -1 }).lean();
}

async function removeAlert(userId, alertId) {
  const result = await AlertThreshold.deleteOne({ _id: alertId, userId });
  if (result.deletedCount === 0) {
    throw new HttpError(404, 'Alert not found.');
  }
}

async function currentValueFor(alert) {
  if (alert.metric === 'returnPct') {
    const snapshot = await FundAnalyticsSnapshot.findOne({ schemeCode: alert.schemeCode, period: alert.period }).lean();
    return snapshot?.returnPct ?? null;
  }
  const latest = await NavHistory.findOne({ schemeCode: alert.schemeCode }).sort({ navDate: -1 }).lean();
  return latest?.navValue ?? null;
}

function isCrossed(alert, currentValue) {
  if (currentValue == null) return false;
  return alert.condition === 'above' ? currentValue >= alert.thresholdValue : currentValue <= alert.thresholdValue;
}

// Batch job (see jobs/alertCheckJob.js, wired into the daily refresh):
// evaluates every active alert against the just-refreshed data and emails
// the owning user for any that just crossed their threshold.
async function checkAllAlerts() {
  const alerts = await AlertThreshold.find({ active: true }).lean();
  let triggered = 0;
  for (const alert of alerts) {
    // eslint-disable-next-line no-await-in-loop
    const currentValue = await currentValueFor(alert);
    if (!isCrossed(alert, currentValue)) continue;

    const cooledDown = !alert.lastTriggeredAt || Date.now() - new Date(alert.lastTriggeredAt).getTime() > RETRIGGER_COOLDOWN_MS;
    if (!cooledDown) continue;

    // eslint-disable-next-line no-await-in-loop
    const user = await User.findById(alert.userId).lean();
    if (!user) continue;

    const metricLabel = alert.metric === 'returnPct' ? `${alert.period} Return` : 'Current NAV';
    const suffix = alert.metric === 'returnPct' ? '%' : '';
    const subject = `Alert: ${alert.schemeName} ${metricLabel} is now ${alert.condition} ${alert.thresholdValue}${suffix}`;
    try {
      // eslint-disable-next-line no-await-in-loop
      await sendMail({
        to: user.email,
        subject,
        text: `${alert.schemeName}'s ${metricLabel} is currently ${currentValue}${suffix}, which is ${alert.condition} your threshold of ${alert.thresholdValue}${suffix}.`,
        html: `<p><strong>${alert.schemeName}</strong>'s ${metricLabel} is currently <strong>${currentValue}${suffix}</strong>, which is ${alert.condition} your threshold of ${alert.thresholdValue}${suffix}.</p>`,
      });
      // eslint-disable-next-line no-await-in-loop
      await AlertThreshold.updateOne({ _id: alert._id }, { $set: { lastTriggeredAt: new Date() } });
      triggered += 1;
    } catch (err) {
      logger.warn(`checkAllAlerts: failed to notify ${user.email} for alert ${alert._id}: ${err.message}`);
    }
  }
  logger.info(`Alert check: evaluated ${alerts.length} alerts, triggered ${triggered}.`);
  return { evaluated: alerts.length, triggered };
}

module.exports = { createAlert, listAlerts, removeAlert, checkAllAlerts };
