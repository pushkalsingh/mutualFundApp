const SchemeMaster = require('../models/SchemeMaster');
const AumHistory = require('../models/AumHistory');
const { fetchAumByScheme } = require('./sources/aumSource');
const logger = require('../utils/logger');

function todayUtcMidnight() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

// Populates SchemeMaster.aumCr for whichever curated schemes the AUM
// mirror has data for, and appends today's reading to aum_history so the
// AUM Trend module (see services/aumTrendService.js) has a real,
// accumulating time series to work with. Best-effort: schemes with no
// match simply keep aumCr unset (shows as "—" in the UI) rather than
// failing the whole ingestion run — AAUM coverage lags new fund launches
// by a quarter.
async function ingestAum(schemeCodes) {
  let aumMap;
  try {
    aumMap = await fetchAumByScheme();
  } catch (err) {
    logger.warn(`ingestAum: failed to fetch AUM data, leaving aumCr unset (${err.message})`);
    return 0;
  }
  const today = todayUtcMidnight();
  const schemeOps = [];
  const historyOps = [];
  for (const schemeCode of schemeCodes) {
    const aumCr = aumMap.get(schemeCode);
    if (aumCr != null) {
      schemeOps.push({
        updateOne: { filter: { schemeCode }, update: { $set: { aumCr } } },
      });
      historyOps.push({
        updateOne: {
          filter: { schemeCode, date: today },
          update: { $set: { aumCr } },
          upsert: true,
        },
      });
    }
  }
  if (schemeOps.length > 0) await SchemeMaster.bulkWrite(schemeOps);
  if (historyOps.length > 0) await AumHistory.bulkWrite(historyOps);
  return schemeOps.length;
}

module.exports = ingestAum;
