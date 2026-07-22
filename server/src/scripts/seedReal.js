require('dotenv').config();
const { connectDb, disconnectDb } = require('../config/db');
const { runDailyRefresh } = require('../jobs/dailyRefreshJob');
const logger = require('../utils/logger');

// CLI entry point for the same real-data refresh the in-process scheduler
// (jobs/scheduler.js) runs automatically — see that file for the daily
// schedule. Useful for an on-demand refresh outside the schedule.
async function main() {
  await connectDb(process.env.MONGODB_URI);
  await runDailyRefresh();
  await disconnectDb();
}

main().catch((err) => {
  logger.error('Real-data seed failed:', err);
  process.exit(1);
});
