require('dotenv').config();
const createApp = require('./app');
const { connectDb } = require('./config/db');
const { startDailyRefreshScheduler, startHoldingsRefreshScheduler } = require('./jobs/scheduler');
const logger = require('./utils/logger');

const PORT = process.env.PORT || 3000;

async function main() {
  await connectDb(process.env.MONGODB_URI);
  const app = createApp();
  app.listen(PORT, () => {
    logger.info(`Mutual Fund Analyzer API listening on port ${PORT}`);
  });

  if (process.env.ENABLE_DAILY_REFRESH !== 'false') {
    startDailyRefreshScheduler();
  }
  startHoldingsRefreshScheduler();
}

main().catch((err) => {
  logger.error('Failed to start server:', err);
  process.exit(1);
});
