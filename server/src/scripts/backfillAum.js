require('dotenv').config();
const { connectDb, disconnectDb } = require('../config/db');
const SchemeMaster = require('../models/SchemeMaster');
const ingestAum = require('../ingestion/ingestAum');
const logger = require('../utils/logger');

// One-off/on-demand backfill for existing schemes without a full reseed —
// the daily refresh (runSeed with withAum: true) does this automatically
// going forward.
async function main() {
  await connectDb(process.env.MONGODB_URI);
  const schemes = await SchemeMaster.find({}).select('schemeCode').lean();
  const count = await ingestAum(schemes.map((s) => s.schemeCode));
  logger.info(`Updated AUM for ${count} of ${schemes.length} schemes`);
  await disconnectDb();
}

main().catch((err) => {
  logger.error('AUM backfill failed:', err);
  process.exit(1);
});
