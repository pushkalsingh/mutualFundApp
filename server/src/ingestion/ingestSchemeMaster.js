const SchemeMaster = require('../models/SchemeMaster');

// Thin orchestrator: takes any source implementing the IngestionSource
// contract and upserts into Mongo. Swapping `source` (sample -> amfi) is
// the only change needed to move to real data later.
async function ingestSchemeMaster(source) {
  const records = await source.fetchSchemeMaster();
  const ops = records.map((r) => ({
    updateOne: {
      filter: { schemeCode: r.schemeCode },
      update: { $set: r },
      upsert: true,
    },
  }));
  if (ops.length > 0) await SchemeMaster.bulkWrite(ops);
  return records;
}

module.exports = ingestSchemeMaster;
