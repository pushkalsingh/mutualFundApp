const NavHistory = require('../models/NavHistory');

async function ingestNavHistory(source, { schemeCode, startDate, endDate }) {
  const records = await source.fetchNavHistory({ schemeCode, startDate, endDate });
  const ops = records.map((r) => ({
    updateOne: {
      filter: { schemeCode, navDate: r.navDate },
      update: { $set: { schemeCode, navDate: r.navDate, navValue: r.navValue } },
      upsert: true,
    },
  }));
  if (ops.length > 0) await NavHistory.bulkWrite(ops);
  return records.length;
}

module.exports = ingestNavHistory;
