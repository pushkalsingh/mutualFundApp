require('dotenv').config();
const { connectDb, disconnectDb } = require('../config/db');
const sampleDataSource = require('../ingestion/sources/sampleDataSource');
const { runSeed } = require('../ingestion/runSeed');
const logger = require('../utils/logger');

async function seed() {
  await connectDb(process.env.MONGODB_URI);
  await runSeed({
    mfSource: sampleDataSource,
    niftySource: sampleDataSource,
    windowMonths: sampleDataSource.GENERATION_WINDOW_MONTHS,
    sourceLabel: 'sample',
  });
  await disconnectDb();
  logger.info('Seed complete (synthetic sample data). Run "npm run analyze" next.');
}

seed().catch((err) => {
  logger.error('Seed failed:', err);
  process.exit(1);
});
