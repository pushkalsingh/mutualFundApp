const NiftyHistory = require('../models/NiftyHistory');
const HttpError = require('../utils/httpError');
const { resolvePeriod } = require('./periodService');
const math = require('../analytics/math');

async function getNiftySeries(periodQuery) {
  const latest = await NiftyHistory.findOne().sort({ tradeDate: -1 }).lean();
  if (!latest) {
    throw new HttpError(503, 'No benchmark data available. Run the seed script first.');
  }
  const { startDate, endDate, label } = resolvePeriod(periodQuery, latest.tradeDate);
  const points = await NiftyHistory.find({ tradeDate: { $gte: startDate, $lte: endDate } })
    .sort({ tradeDate: 1 })
    .lean();
  if (points.length === 0) {
    throw new HttpError(404, `No Nifty 50 data for period ${label}`);
  }
  const returnPct = math.pctReturn(points[0].closingValue, points[points.length - 1].closingValue);
  return {
    period: label,
    asOf: latest.tradeDate,
    returnPct,
    series: points.map((p) => ({ date: p.tradeDate, closingValue: p.closingValue })),
  };
}

module.exports = { getNiftySeries };
