const SchemeMaster = require('../models/SchemeMaster');
const NavHistory = require('../models/NavHistory');
const NiftyHistory = require('../models/NiftyHistory');
const FundAnalyticsSnapshot = require('../models/FundAnalyticsSnapshot');
const IngestionMeta = require('../models/IngestionMeta');
const ingestSchemeMaster = require('./ingestSchemeMaster');
const ingestNavHistory = require('./ingestNavHistory');
const ingestNiftyHistory = require('./ingestNiftyHistory');
const ingestAum = require('./ingestAum');
const ingestCategoryBenchmarks = require('./ingestCategoryBenchmarks');
const { subtractMonths } = require('../utils/dateUtils');
const logger = require('../utils/logger');

// Shared by both seed scripts: `mfSource` supplies scheme master + NAV
// history, `niftySource` supplies the benchmark series. They're separate
// params (not one merged source) because the real-data path sources funds
// from mfapi.in but the benchmark from Yahoo Finance — the sample path
// just passes the same object for both. `withAum`/`withCategoryBenchmarks`
// are opt-in (real-data path only) since the sample source already bakes
// synthetic aumCr values into its scheme records and doesn't need category
// benchmarks for its demo purpose.
async function runSeed({ mfSource, niftySource, windowMonths, sourceLabel, withAum = false, withCategoryBenchmarks = false }) {
  logger.info('Clearing existing collections...');
  await Promise.all([
    SchemeMaster.deleteMany({}),
    NavHistory.deleteMany({}),
    NiftyHistory.deleteMany({}),
    FundAnalyticsSnapshot.deleteMany({}),
  ]);

  const endDate = new Date();
  const startDate = subtractMonths(endDate, windowMonths);

  const schemes = await ingestSchemeMaster(mfSource);
  logger.info(`Inserted ${schemes.length} schemes into scheme_master`);

  let totalNavDocs = 0;
  for (const scheme of schemes) {
    // eslint-disable-next-line no-await-in-loop
    const count = await ingestNavHistory(mfSource, {
      schemeCode: scheme.schemeCode,
      startDate,
      endDate,
    });
    totalNavDocs += count;
  }
  logger.info(`Inserted ${totalNavDocs} nav_history documents across ${schemes.length} schemes`);

  const niftyCount = await ingestNiftyHistory(niftySource, { startDate, endDate });
  logger.info(`Inserted ${niftyCount} nifty_history documents`);

  if (withAum) {
    const aumCount = await ingestAum(schemes.map((s) => s.schemeCode));
    logger.info(`Updated AUM for ${aumCount} of ${schemes.length} schemes`);
  }

  if (withCategoryBenchmarks) {
    await ingestCategoryBenchmarks({ startDate, endDate });
  }

  await IngestionMeta.deleteMany({});
  await IngestionMeta.create({ source: sourceLabel, seededAt: new Date() });

  return { schemeCount: schemes.length, navDocCount: totalNavDocs, niftyDocCount: niftyCount };
}

module.exports = { runSeed };
