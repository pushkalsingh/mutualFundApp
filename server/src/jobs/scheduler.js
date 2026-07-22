const cron = require('node-cron');
const IngestionMeta = require('../models/IngestionMeta');
const SchemeMaster = require('../models/SchemeMaster');
const FundHoldings = require('../models/FundHoldings');
const amfiSource = require('../ingestion/sources/amfiSource');
const { runDailyRefresh } = require('./dailyRefreshJob');
const { runHoldingsRefresh } = require('./holdingsRefreshJob');
const logger = require('../utils/logger');

// AMFI typically publishes each business day's NAV by mid-late evening
// IST, so 9 PM IST is a reasonable default daily refresh time. Both are
// overridable via .env for a different market/data-publish schedule.
const DEFAULT_CRON_SCHEDULE = '0 21 * * *';
const DEFAULT_CRON_TIMEZONE = 'Asia/Kolkata';
const STALE_THRESHOLD_MS = 24 * 60 * 60 * 1000;

// Only touches the database if it's empty or already on the 'real'
// pipeline — if someone deliberately re-seeded with the synthetic sample
// source (`npm run seed`), the scheduler won't silently switch them back
// to real data out from under them.
async function refreshIfAppropriate(reason) {
  const meta = await IngestionMeta.findOne().lean();
  if (meta && meta.source === 'sample') {
    logger.info(`Scheduler: skipping ${reason} refresh — currently seeded with synthetic sample data (run "npm run seed:real" to switch to live data).`);
    return;
  }
  await runDailyRefresh();
}

// Catches up immediately on startup instead of waiting for the next
// scheduled run, in two cases:
//  1. Data is missing or more than 24h stale (e.g. the server was off when
//     the scheduled time passed).
//  2. The configured fund roster (CURATED_SCHEME_CODES in amfiSource.js)
//     has grown/changed since the DB was last seeded — e.g. after adding
//     more funds/categories to the code, a restart self-heals the data to
//     match instead of silently running against a stale, incomplete set.
async function maybeCatchUpOnStartup() {
  const meta = await IngestionMeta.findOne().lean();
  const isStale = !meta || Date.now() - new Date(meta.seededAt).getTime() > STALE_THRESHOLD_MS;

  const expectedCount = amfiSource.CURATED_SCHEME_CODES.length;
  const actualCount = meta?.source === 'real' ? await SchemeMaster.countDocuments() : expectedCount;
  const isOutOfSync = meta?.source === 'real' && actualCount !== expectedCount;

  if (!isStale && !isOutOfSync) {
    logger.info('Scheduler: existing data is current and matches the configured fund roster, skipping startup catch-up.');
    return;
  }
  if (isOutOfSync) {
    logger.info(`Scheduler: fund roster changed (DB has ${actualCount} schemes, code now configures ${expectedCount}) — refreshing to match.`);
  } else {
    logger.info('Scheduler: no data or data older than 24h found, running an immediate catch-up refresh...');
  }
  await refreshIfAppropriate('startup catch-up');
}

function startDailyRefreshScheduler() {
  const schedule = process.env.REFRESH_CRON_SCHEDULE || DEFAULT_CRON_SCHEDULE;
  const timezone = process.env.REFRESH_CRON_TIMEZONE || DEFAULT_CRON_TIMEZONE;

  cron.schedule(schedule, () => refreshIfAppropriate('scheduled'), { timezone });
  logger.info(`Scheduler: daily real-data refresh scheduled for "${schedule}" (${timezone}). Set ENABLE_DAILY_REFRESH=false to disable.`);

  maybeCatchUpOnStartup().catch((err) => logger.error('Scheduler: startup catch-up check failed:', err));
}

// Holdings (portfolio composition) update monthly at the source and are
// fetched from an undocumented, ToS-sensitive third-party page (see
// ingestion/sources/growwHoldingsSource.js) — kept on a separate, far less
// frequent schedule than the daily NAV refresh, and independently
// disableable via ENABLE_HOLDINGS_REFRESH.
const DEFAULT_HOLDINGS_CRON_SCHEDULE = '0 3 * * 0'; // weekly, Sunday 3 AM
const HOLDINGS_STALE_THRESHOLD_MS = 7 * 24 * 60 * 60 * 1000;

async function maybeCatchUpHoldingsOnStartup() {
  const meta = await IngestionMeta.findOne().lean();
  if (meta?.source === 'sample') {
    logger.info('Scheduler: skipping holdings catch-up — currently seeded with synthetic sample data.');
    return;
  }
  const holdingsCount = await FundHoldings.countDocuments();
  if (holdingsCount === 0) {
    logger.info('Scheduler: no holdings data found, running an immediate holdings refresh...');
    await runHoldingsRefresh();
    return;
  }
  const oldest = await FundHoldings.findOne().sort({ fetchedAt: 1 }).lean();
  const isStale = !oldest || Date.now() - new Date(oldest.fetchedAt).getTime() > HOLDINGS_STALE_THRESHOLD_MS;
  if (isStale) {
    logger.info('Scheduler: holdings data is more than a week old, refreshing...');
    await runHoldingsRefresh();
  } else {
    logger.info('Scheduler: existing holdings data is current, skipping startup catch-up.');
  }
}

function startHoldingsRefreshScheduler() {
  if (process.env.ENABLE_HOLDINGS_REFRESH === 'false') {
    logger.info('Scheduler: holdings refresh disabled (ENABLE_HOLDINGS_REFRESH=false).');
    return;
  }
  const schedule = process.env.HOLDINGS_CRON_SCHEDULE || DEFAULT_HOLDINGS_CRON_SCHEDULE;
  const timezone = process.env.REFRESH_CRON_TIMEZONE || DEFAULT_CRON_TIMEZONE;

  cron.schedule(schedule, () => runHoldingsRefresh(), { timezone });
  logger.info(`Scheduler: weekly holdings refresh scheduled for "${schedule}" (${timezone}). Set ENABLE_HOLDINGS_REFRESH=false to disable.`);

  maybeCatchUpHoldingsOnStartup().catch((err) => logger.error('Scheduler: holdings startup catch-up failed:', err));
}

module.exports = { startDailyRefreshScheduler, startHoldingsRefreshScheduler };
