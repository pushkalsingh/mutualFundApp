const { ingestFundHoldings } = require('../ingestion/ingestFundHoldings');
const { ingestStockSnapshots } = require('../ingestion/ingestStockSnapshots');
const holdingsRefreshStatus = require('./holdingsRefreshStatus');
const logger = require('../utils/logger');

// Refreshes holdings AND the per-stock market data derived from them
// (market cap, price, 6M return, trend) in one pipeline — the latter
// depends on the former's stockSearchId references, so it must run after,
// not in parallel. Both are covered by the same in-progress flag since
// they're one logical unit of work from the caller's perspective (the
// "Update to Latest Data" button, the weekly schedule, or `npm run
// seed:holdings` all trigger this single function).
async function runHoldingsRefresh() {
  if (holdingsRefreshStatus.isRefreshing()) {
    logger.info('Holdings refresh: already in progress, skipping this trigger.');
    return;
  }
  holdingsRefreshStatus.setRefreshing(true);
  logger.info('Holdings refresh: starting...');
  try {
    await ingestFundHoldings();
    logger.info('Holdings refresh: complete. Starting stock snapshot refresh...');
    await ingestStockSnapshots();
    logger.info('Stock snapshot refresh: complete.');
  } catch (err) {
    logger.error('Holdings/stock refresh failed:', err);
  } finally {
    holdingsRefreshStatus.setRefreshing(false);
  }
}

module.exports = { runHoldingsRefresh };
