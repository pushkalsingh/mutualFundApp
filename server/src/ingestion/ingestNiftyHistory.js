const NiftyHistory = require('../models/NiftyHistory');

async function ingestNiftyHistory(source, { startDate, endDate }) {
  const records = await source.fetchNiftyHistory({ startDate, endDate });
  const ops = records.map((r) => ({
    updateOne: {
      filter: { tradeDate: r.tradeDate },
      update: { $set: r },
      upsert: true,
    },
  }));
  if (ops.length > 0) await NiftyHistory.bulkWrite(ops);
  return records.length;
}

module.exports = ingestNiftyHistory;
