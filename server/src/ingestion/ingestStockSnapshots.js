const FundHoldings = require('../models/FundHoldings');
const StockSnapshot = require('../models/StockSnapshot');
const growwStockSource = require('./sources/growwStockSource');
const logger = require('../utils/logger');

const REQUEST_DELAY_MS = 300;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Fetches market cap / price / 6-month return / trend for every unique
// stock referenced across all funds' holdings (deduped — the same stock
// shows up in many funds' top 10). Run after ingestFundHoldings() since it
// depends on FundHoldings already containing stockSearchId references
// (see jobs/holdingsRefreshJob.js, which chains the two).
async function ingestStockSnapshots() {
  const holdingsDocs = await FundHoldings.find().select('holdings.stockSearchId').lean();
  const uniqueIds = [
    ...new Set(holdingsDocs.flatMap((doc) => doc.holdings.map((h) => h.stockSearchId).filter(Boolean))),
  ];

  let updated = 0;
  let skipped = 0;

  for (const stockSearchId of uniqueIds) {
    // eslint-disable-next-line no-await-in-loop
    const snapshot = await growwStockSource.fetchStockSnapshot(stockSearchId).catch((err) => {
      logger.warn(`ingestStockSnapshots: failed for "${stockSearchId}": ${err.message}`);
      return null;
    });
    if (!snapshot) {
      skipped += 1;
    } else {
      // eslint-disable-next-line no-await-in-loop
      await StockSnapshot.updateOne(
        { stockSearchId },
        { $set: { ...snapshot, fetchedAt: new Date() } },
        { upsert: true },
      );
      updated += 1;
    }
    // eslint-disable-next-line no-await-in-loop
    await sleep(REQUEST_DELAY_MS);
  }

  logger.info(`Stock snapshot refresh: updated=${updated} skipped=${skipped} (of ${uniqueIds.length} unique stocks)`);
  return { updated, skipped, total: uniqueIds.length };
}

module.exports = { ingestStockSnapshots };
