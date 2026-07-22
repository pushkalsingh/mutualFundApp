const SchemeMaster = require('../models/SchemeMaster');
const AumHistory = require('../models/AumHistory');
const HttpError = require('../utils/httpError');

// Module D's "AUM Trend Analysis" — reads back the time series
// ingestion/ingestAum.js has been accumulating one data point per day.
// With only real data to work from, this necessarily starts thin (a
// single point on day one) and gets more useful the longer the app runs;
// callers should treat `points.length < 2` as "not enough history for a
// trend yet" rather than an error.
async function getAumTrend(schemeCode) {
  const scheme = await SchemeMaster.findOne({ schemeCode }).lean();
  if (!scheme) {
    throw new HttpError(404, `Unknown scheme code ${schemeCode}`);
  }

  const points = await AumHistory.find({ schemeCode }).sort({ date: 1 }).lean();
  if (points.length === 0) {
    return { available: false, schemeCode, schemeName: scheme.schemeName };
  }

  const earliest = points[0];
  const latest = points[points.length - 1];
  const changePct = points.length > 1 ? ((latest.aumCr - earliest.aumCr) / earliest.aumCr) * 100 : null;

  return {
    available: true,
    schemeCode,
    schemeName: scheme.schemeName,
    points: points.map((p) => ({ date: p.date, aumCr: p.aumCr })),
    latestAumCr: latest.aumCr,
    trackingSince: earliest.date,
    changePct,
  };
}

module.exports = { getAumTrend };
