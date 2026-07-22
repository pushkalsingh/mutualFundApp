const Watchlist = require('../models/Watchlist');
const SchemeMaster = require('../models/SchemeMaster');
const FundAnalyticsSnapshot = require('../models/FundAnalyticsSnapshot');
const HttpError = require('../utils/httpError');
const { DEFAULT_PERIOD } = require('../config/constants');

async function addToWatchlist(userId, schemeCode) {
  const scheme = await SchemeMaster.findOne({ schemeCode: Number(schemeCode) }).lean();
  if (!scheme) {
    throw new HttpError(404, `Unknown scheme code ${schemeCode}.`);
  }
  try {
    return await Watchlist.create({ userId, schemeCode: scheme.schemeCode, schemeName: scheme.schemeName });
  } catch (err) {
    if (err.code === 11000) {
      throw new HttpError(409, `${scheme.schemeName} is already on your watchlist.`);
    }
    throw err;
  }
}

async function removeFromWatchlist(userId, schemeCode) {
  const result = await Watchlist.deleteOne({ userId, schemeCode: Number(schemeCode) });
  if (result.deletedCount === 0) {
    throw new HttpError(404, 'Watchlist entry not found.');
  }
}

// Enriches each watchlist entry with its current 6M-period snapshot (same
// default period as leaderboards) so the page is useful at a glance
// without a separate per-fund request from the client.
async function listWatchlist(userId) {
  const entries = await Watchlist.find({ userId }).sort({ createdAt: -1 }).lean();
  if (entries.length === 0) return [];

  const schemeCodes = entries.map((e) => e.schemeCode);
  const [schemes, snapshots] = await Promise.all([
    SchemeMaster.find({ schemeCode: { $in: schemeCodes } }).lean(),
    FundAnalyticsSnapshot.find({ schemeCode: { $in: schemeCodes }, period: '6M' }).lean(),
  ]);
  const schemeByCode = new Map(schemes.map((s) => [s.schemeCode, s]));
  const snapshotByCode = new Map(snapshots.map((s) => [s.schemeCode, s]));

  return entries.map((e) => {
    const scheme = schemeByCode.get(e.schemeCode);
    const snapshot = snapshotByCode.get(e.schemeCode);
    return {
      schemeCode: e.schemeCode,
      schemeName: e.schemeName,
      addedAt: e.createdAt,
      category: scheme?.category ?? null,
      amcName: scheme?.amcName ?? null,
      aumCr: scheme?.aumCr ?? null,
      period: DEFAULT_PERIOD.toUpperCase(),
      returnPct: snapshot?.returnPct ?? null,
      alpha: snapshot?.alpha ?? null,
      currentNav: snapshot?.currentNav ?? null,
    };
  });
}

module.exports = { addToWatchlist, removeFromWatchlist, listWatchlist };
