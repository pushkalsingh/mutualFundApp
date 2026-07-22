const SchemeMaster = require('../models/SchemeMaster');
const FundHoldings = require('../models/FundHoldings');
const growwHoldingsSource = require('./sources/growwHoldingsSource');
const logger = require('../utils/logger');

const REQUEST_DELAY_MS = 300;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Fetches and upserts top-10 equity holdings for every scheme currently in
// scheme_master. Separate from the daily NAV/Nifty refresh (runSeed) since
// holdings update monthly, not daily, and fetching them for ~75 funds is
// slow (two Groww requests per fund) — bundling it into the daily job
// would needlessly slow that down and hammer Groww for no benefit.
async function ingestFundHoldings() {
  const schemes = await SchemeMaster.find().select('schemeCode schemeName').lean();
  let updated = 0;
  let skipped = 0;

  for (const scheme of schemes) {
    // eslint-disable-next-line no-await-in-loop
    const result = await growwHoldingsSource.fetchHoldings({
      schemeCode: scheme.schemeCode,
      schemeName: scheme.schemeName,
    });
    if (!result || result.holdings.length === 0) {
      skipped += 1;
    } else {
      // eslint-disable-next-line no-await-in-loop
      await FundHoldings.updateOne(
        { schemeCode: scheme.schemeCode },
        {
          $set: {
            schemeCode: scheme.schemeCode,
            holdings: result.holdings,
            portfolioDate: result.portfolioDate,
            fetchedAt: new Date(),
          },
        },
        { upsert: true },
      );
      updated += 1;
    }
    // eslint-disable-next-line no-await-in-loop
    await sleep(REQUEST_DELAY_MS);
  }

  logger.info(`Holdings refresh: updated=${updated} skipped=${skipped} (of ${schemes.length} schemes)`);
  return { updated, skipped, total: schemes.length };
}

module.exports = { ingestFundHoldings };
