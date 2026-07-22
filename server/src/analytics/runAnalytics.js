const SchemeMaster = require('../models/SchemeMaster');
const NiftyHistory = require('../models/NiftyHistory');
const FundAnalyticsSnapshot = require('../models/FundAnalyticsSnapshot');
const { computeSnapshotForScheme } = require('./analyticsEngine');
const { resolvePeriod } = require('../services/periodService');
const { DEFAULT_TRACKING_WEIGHTS } = require('../config/constants');
const math = require('./math');
const logger = require('../utils/logger');

async function runAnalytics({ periodQuery = '6m', weights = DEFAULT_TRACKING_WEIGHTS } = {}) {
  const latestNifty = await NiftyHistory.findOne().sort({ tradeDate: -1 }).lean();
  if (!latestNifty) {
    throw new Error('No nifty_history data found. Run the seed script first.');
  }
  const analysisDate = latestNifty.tradeDate;
  const { startDate, endDate, label } = resolvePeriod(periodQuery, analysisDate);

  const niftyPoints = await NiftyHistory.find({ tradeDate: { $gte: startDate, $lte: endDate } })
    .sort({ tradeDate: 1 })
    .lean();
  const niftyStart = niftyPoints[0];
  const niftyEnd = niftyPoints[niftyPoints.length - 1];
  const niftyReturnPct = math.pctReturn(niftyStart.closingValue, niftyEnd.closingValue);

  const schemes = await SchemeMaster.find().lean();

  let computed = 0;
  let skipped = 0;
  let errored = 0;
  const bulkOps = [];

  for (const scheme of schemes) {
    if (scheme.launchDate > startDate) {
      skipped += 1;
      logger.info(`Skipping ${scheme.schemeName} (${scheme.schemeCode}): younger than ${label} window`);
      continue;
    }
    try {
      const snapshot = await computeSnapshotForScheme({
        schemeCode: scheme.schemeCode,
        startDate,
        endDate,
        niftyPoints,
        niftyReturnPct,
        weights,
      });
      if (!snapshot) {
        skipped += 1;
        continue;
      }
      bulkOps.push({
        updateOne: {
          filter: { schemeCode: scheme.schemeCode, period: label },
          update: { $set: { ...snapshot, period: label, computedAt: new Date() } },
          upsert: true,
        },
      });
      computed += 1;
    } catch (err) {
      errored += 1;
      logger.error(`Failed to compute snapshot for ${scheme.schemeCode}`, err);
    }
  }

  if (bulkOps.length > 0) {
    await FundAnalyticsSnapshot.bulkWrite(bulkOps);
  }

  logger.info(`Analytics run complete: computed=${computed} skipped=${skipped} errored=${errored} asOf=${analysisDate.toISOString()}`);
  return { computed, skipped, errored, analysisDate, niftyReturnPct };
}

module.exports = { runAnalytics };
