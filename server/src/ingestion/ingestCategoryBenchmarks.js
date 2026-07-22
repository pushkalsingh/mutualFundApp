const CategoryBenchmarkHistory = require('../models/CategoryBenchmarkHistory');
const { fetchYahooCloseSeries } = require('../utils/yahooChart');
const { CATEGORY_BENCHMARKS } = require('../config/constants');
const logger = require('../utils/logger');

// Best-effort, like ingestAum.js: a failed fetch for one category
// benchmark (Yahoo's unofficial API, could change/rate-limit) shouldn't
// fail the whole daily refresh — schemes in that category just fall back
// to no category-specific alpha (Nifty 50 comparison is unaffected).
async function ingestCategoryBenchmarks({ startDate, endDate }) {
  let total = 0;
  for (const [categoryKey, def] of Object.entries(CATEGORY_BENCHMARKS)) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const points = await fetchYahooCloseSeries(def.ticker, { startDate, endDate });
      const ops = points.map((p) => ({
        updateOne: {
          filter: { categoryKey, tradeDate: p.date },
          update: { $set: { closingValue: p.close } },
          upsert: true,
        },
      }));
      if (ops.length > 0) {
        // eslint-disable-next-line no-await-in-loop
        await CategoryBenchmarkHistory.bulkWrite(ops);
      }
      total += ops.length;
      logger.info(`ingestCategoryBenchmarks: ${categoryKey} (${def.ticker}) — ${ops.length} points`);
    } catch (err) {
      logger.warn(`ingestCategoryBenchmarks: failed for ${categoryKey} (${def.ticker}): ${err.message}`);
    }
  }
  return total;
}

module.exports = ingestCategoryBenchmarks;
