require('dotenv').config();
const { connectDb, disconnectDb } = require('../config/db');
const { runHoldingsRefresh } = require('../jobs/holdingsRefreshJob');
const logger = require('../utils/logger');

async function main() {
  await connectDb(process.env.MONGODB_URI);
  await runHoldingsRefresh();
  await disconnectDb();
}

main().catch((err) => {
  logger.error('Holdings seed failed:', err);
  process.exit(1);
});
