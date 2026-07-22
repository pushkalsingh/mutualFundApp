const amfiSource = require('../ingestion/sources/amfiSource');
const nseSource = require('../ingestion/sources/nseSource');
const { runSeed } = require('../ingestion/runSeed');
const { runAnalytics } = require('../analytics/runAnalytics');
const { PERIOD_DEFINITIONS, INGESTION_WINDOW_MONTHS } = require('../config/constants');
const refreshStatus = require('./refreshStatus');
const alertService = require('../services/alertService');
const logger = require('../utils/logger');

// Re-ingests real AMFI (via mfapi.in) + NSE (via Yahoo Finance) data and
// recomputes the analytics snapshot for every supported period (1M/3M/6M/
// 1Y — see config/constants.js). Used by the standalone `npm run seed:real`
// script, the in-process scheduler (jobs/scheduler.js), and the "Update to
// Latest Data" button in the UI (via /api/meta/refresh) — all three call
// this same function so there's one code path to keep data current,
// whether triggered by a human or automatically.
async function runDailyRefresh() {
  if (refreshStatus.isRefreshing()) {
    logger.info('Daily refresh: already in progress, skipping this trigger.');
    return;
  }
  refreshStatus.setRefreshing(true);
  logger.info('Daily refresh: starting real-data seed + analytics run...');
  try {
    await runSeed({
      mfSource: amfiSource,
      niftySource: nseSource,
      windowMonths: INGESTION_WINDOW_MONTHS,
      sourceLabel: 'real',
      withAum: true,
      withCategoryBenchmarks: true,
    });
    for (const periodQuery of Object.keys(PERIOD_DEFINITIONS)) {
      // eslint-disable-next-line no-await-in-loop
      await runAnalytics({ periodQuery });
    }
    if (process.env.ENABLE_ALERT_CHECKS !== 'false') {
      await alertService.checkAllAlerts().catch((err) => logger.error('Alert check failed:', err));
    }
    logger.info('Daily refresh: complete.');
  } catch (err) {
    logger.error('Daily refresh failed:', err);
  } finally {
    refreshStatus.setRefreshing(false);
  }
}

module.exports = { runDailyRefresh };
