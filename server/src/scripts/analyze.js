require('dotenv').config();
const { connectDb, disconnectDb } = require('../config/db');
const { runAnalytics } = require('../analytics/runAnalytics');
const { PERIOD_DEFINITIONS } = require('../config/constants');
const logger = require('../utils/logger');

async function main() {
  await connectDb(process.env.MONGODB_URI);
  for (const periodQuery of Object.keys(PERIOD_DEFINITIONS)) {
    // eslint-disable-next-line no-await-in-loop
    await runAnalytics({ periodQuery });
  }
  await disconnectDb();
}

main().catch((err) => {
  logger.error('Analytics run failed:', err);
  process.exit(1);
});
