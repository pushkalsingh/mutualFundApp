require('dotenv').config();
const { connectDb, disconnectDb } = require('../config/db');
const ingestCategoryBenchmarks = require('../ingestion/ingestCategoryBenchmarks');
const { subtractMonths } = require('../utils/dateUtils');
const { INGESTION_WINDOW_MONTHS } = require('../config/constants');
const logger = require('../utils/logger');

async function main() {
  await connectDb(process.env.MONGODB_URI);
  const endDate = new Date();
  const startDate = subtractMonths(endDate, INGESTION_WINDOW_MONTHS);
  const count = await ingestCategoryBenchmarks({ startDate, endDate });
  logger.info(`Backfilled ${count} category benchmark points`);
  await disconnectDb();
}

main().catch((err) => {
  logger.error('Category benchmark backfill failed:', err);
  process.exit(1);
});
