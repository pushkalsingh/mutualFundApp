const PortfolioHolding = require('../models/PortfolioHolding');
const SchemeMaster = require('../models/SchemeMaster');
const NavHistory = require('../models/NavHistory');
const NiftyHistory = require('../models/NiftyHistory');
const HttpError = require('../utils/httpError');
const { xirr } = require('../analytics/xirr');
const { findFirstOnOrAfter } = require('../utils/dateUtils');

// Resolves the NAV to use for a purchase: the first available NAV on or
// after the requested date. Our ingested history only covers ~8 months
// (see amfiSource.js), so a purchase date older than that has no exact
// match — in that case we fall back to the earliest NAV we do have and
// say so via `usedFallbackDate`, rather than silently using a wrong price
// or hard-failing on a very plausible real-world input (e.g. a 2-year-old
// SIP purchase).
async function resolvePurchaseNav(schemeCode, purchaseDate) {
  const onOrAfter = await NavHistory.findOne({ schemeCode, navDate: { $gte: purchaseDate } })
    .sort({ navDate: 1 })
    .lean();
  if (onOrAfter) {
    return { navValue: onOrAfter.navValue, navDate: onOrAfter.navDate, usedFallbackDate: false };
  }
  // Purchase date is after all data we have (e.g. "today" but the latest
  // refresh hasn't run) — fall back to the most recent NAV we do have.
  const latest = await NavHistory.findOne({ schemeCode }).sort({ navDate: -1 }).lean();
  if (latest) {
    return { navValue: latest.navValue, navDate: latest.navDate, usedFallbackDate: true };
  }
  return null;
}

async function addHolding({ userId, schemeCode, investedAmount, purchaseDate }) {
  const amount = Number(investedAmount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new HttpError(400, 'Invested amount must be a positive number.');
  }
  const parsedDate = new Date(purchaseDate);
  if (Number.isNaN(parsedDate.getTime())) {
    throw new HttpError(400, 'Enter a valid purchase date.');
  }
  if (parsedDate.getTime() > Date.now()) {
    throw new HttpError(400, 'Purchase date cannot be in the future.');
  }

  const scheme = await SchemeMaster.findOne({ schemeCode: Number(schemeCode) }).lean();
  if (!scheme) {
    throw new HttpError(404, `Unknown scheme code ${schemeCode}.`);
  }

  const navResolution = await resolvePurchaseNav(scheme.schemeCode, parsedDate);
  if (!navResolution) {
    throw new HttpError(503, `No NAV history available yet for ${scheme.schemeName}. Try again after the next data refresh.`);
  }

  const units = amount / navResolution.navValue;
  const holding = await PortfolioHolding.create({
    userId,
    schemeCode: scheme.schemeCode,
    schemeName: scheme.schemeName,
    investedAmount: amount,
    purchaseDate: parsedDate,
    purchaseNav: navResolution.navValue,
    units,
  });

  return {
    holding,
    note: navResolution.usedFallbackDate
      ? `No NAV data for ${parsedDate.toISOString().slice(0, 10)} — used the closest available NAV (${navResolution.navDate.toISOString().slice(0, 10)}) instead.`
      : null,
  };
}

// SIP entry mode: instead of one lumpsum lot, creates one PortfolioHolding
// document per monthly installment (each its own lot with its own
// purchase NAV — matches how the model already represents multi-lot
// holdings, see PortfolioHolding.js). Reuses the same
// resolvePurchaseNav fallback behavior as a single lumpsum add.
async function addSipHoldings({ userId, schemeCode, sipAmount, startDate, endDate, dayOfMonth = 1 }) {
  const amount = Number(sipAmount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new HttpError(400, 'SIP amount must be a positive number.');
  }
  const start = new Date(startDate);
  const end = endDate ? new Date(endDate) : new Date();
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
    throw new HttpError(400, 'Enter a valid start/end date range.');
  }

  const scheme = await SchemeMaster.findOne({ schemeCode: Number(schemeCode) }).lean();
  if (!scheme) {
    throw new HttpError(404, `Unknown scheme code ${schemeCode}.`);
  }

  const installmentDates = [];
  let cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), dayOfMonth));
  if (cursor < start) cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  while (cursor <= end && cursor.getTime() <= Date.now()) {
    installmentDates.push(new Date(cursor));
    cursor = new Date(cursor);
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  if (installmentDates.length === 0) {
    throw new HttpError(400, 'No SIP installment dates fall within that range.');
  }

  const holdings = [];
  let usedFallback = false;
  for (const date of installmentDates) {
    // eslint-disable-next-line no-await-in-loop
    const navResolution = await resolvePurchaseNav(scheme.schemeCode, date);
    if (!navResolution) continue; // no NAV data at all for this scheme — skip that installment
    if (navResolution.usedFallbackDate) usedFallback = true;
    holdings.push({
      userId,
      schemeCode: scheme.schemeCode,
      schemeName: scheme.schemeName,
      investedAmount: amount,
      purchaseDate: date,
      purchaseNav: navResolution.navValue,
      units: amount / navResolution.navValue,
    });
  }
  if (holdings.length === 0) {
    throw new HttpError(503, `No NAV history available yet for ${scheme.schemeName}.`);
  }

  const created = await PortfolioHolding.insertMany(holdings);
  return {
    holdings: created,
    installmentCount: created.length,
    note: usedFallback ? 'Some installment dates had no exact NAV match — the closest available NAV was used.' : null,
  };
}

// Gain/loss is computed live from whatever the latest nav_history entry
// currently is — there's no separate "portfolio snapshot" batch job, so a
// user's gains/losses are always as fresh as the last NAV refresh (manual
// button, daily schedule, or startup catch-up) without any extra step.
async function listHoldings(userId) {
  const holdings = await PortfolioHolding.find({ userId }).sort({ purchaseDate: -1 }).lean();
  if (holdings.length === 0) {
    return { holdings: [], summary: { totalInvested: 0, totalCurrentValue: 0, totalGainLoss: 0, totalGainLossPct: 0 } };
  }

  const schemeCodes = [...new Set(holdings.map((h) => h.schemeCode))];
  const latestNavs = await NavHistory.aggregate([
    { $match: { schemeCode: { $in: schemeCodes } } },
    { $sort: { navDate: -1 } },
    { $group: { _id: '$schemeCode', navValue: { $first: '$navValue' }, navDate: { $first: '$navDate' } } },
  ]);
  const navByScheme = new Map(latestNavs.map((n) => [n._id, n]));

  let totalInvested = 0;
  let totalCurrentValue = 0;

  const rows = holdings.map((h) => {
    const current = navByScheme.get(h.schemeCode);
    const currentNav = current?.navValue ?? null;
    const currentValue = currentNav != null ? h.units * currentNav : null;
    const gainLoss = currentValue != null ? currentValue - h.investedAmount : null;
    const gainLossPct = gainLoss != null ? (gainLoss / h.investedAmount) * 100 : null;

    totalInvested += h.investedAmount;
    if (currentValue != null) totalCurrentValue += currentValue;

    return {
      id: h._id,
      schemeCode: h.schemeCode,
      schemeName: h.schemeName,
      investedAmount: h.investedAmount,
      purchaseDate: h.purchaseDate,
      purchaseNav: h.purchaseNav,
      units: h.units,
      currentNav,
      currentNavDate: current?.navDate ?? null,
      currentValue,
      gainLoss,
      gainLossPct,
    };
  });

  const totalGainLoss = totalCurrentValue - totalInvested;
  const totalGainLossPct = totalInvested > 0 ? (totalGainLoss / totalInvested) * 100 : 0;

  return {
    holdings: rows,
    summary: { totalInvested, totalCurrentValue, totalGainLoss, totalGainLossPct },
  };
}

// Portfolio-wide XIRR: every lot's purchase is an outflow on its own
// purchase date (real cash-flow timing, unlike a simple weighted-average
// return), and the current total value is the single terminal inflow —
// same xirr() solver as the standalone SIP simulator.
async function getPortfolioXirr(userId) {
  const holdings = await PortfolioHolding.find({ userId }).lean();
  if (holdings.length === 0) {
    return { available: false, reason: 'no_holdings' };
  }

  const schemeCodes = [...new Set(holdings.map((h) => h.schemeCode))];
  const latestNavs = await NavHistory.aggregate([
    { $match: { schemeCode: { $in: schemeCodes } } },
    { $sort: { navDate: -1 } },
    { $group: { _id: '$schemeCode', navValue: { $first: '$navValue' }, navDate: { $first: '$navDate' } } },
  ]);
  const navByScheme = new Map(latestNavs.map((n) => [n._id, n]));

  const cashFlows = holdings.map((h) => ({ date: h.purchaseDate, amount: -h.investedAmount }));
  let currentValue = 0;
  let latestDate = null;
  for (const h of holdings) {
    const current = navByScheme.get(h.schemeCode);
    if (current) {
      currentValue += h.units * current.navValue;
      if (!latestDate || current.navDate > latestDate) latestDate = current.navDate;
    }
  }
  if (!latestDate) {
    return { available: false, reason: 'no_current_nav' };
  }
  cashFlows.push({ date: latestDate, amount: currentValue });
  cashFlows.sort((a, b) => a.date - b.date);

  const rate = xirr(cashFlows);
  return { available: true, xirrPct: rate != null ? rate * 100 : null, currentValue, asOfDate: latestDate };
}

// Value-over-time for the portfolio-vs-Nifty-50 chart. Because real money
// went in on different dates (not one lumpsum at t=0), a naive "rebase both
// series to 100 at the start" comparison would be misleading — instead,
// for each historical date this simulates "what if every rupee actually
// invested had instead bought Nifty 50 on that same date," so the two
// lines are a genuine apples-to-apples comparison of cash-flow-weighted
// growth, not just index level vs. portfolio value.
async function getPortfolioHistory(userId) {
  const holdings = await PortfolioHolding.find({ userId }).sort({ purchaseDate: 1 }).lean();
  if (holdings.length === 0) {
    return { available: false, reason: 'no_holdings' };
  }

  const schemeCodes = [...new Set(holdings.map((h) => h.schemeCode))];
  const earliestDate = holdings[0].purchaseDate;

  const [navSeriesByScheme, niftyPoints] = await Promise.all([
    Promise.all(
      schemeCodes.map(async (code) => [
        code,
        await NavHistory.find({ schemeCode: code, navDate: { $gte: earliestDate } }).sort({ navDate: 1 }).lean(),
      ]),
    ).then((entries) => new Map(entries)),
    NiftyHistory.find({ tradeDate: { $gte: earliestDate } }).sort({ tradeDate: 1 }).lean(),
  ]);

  if (niftyPoints.length === 0) {
    return { available: false, reason: 'no_benchmark_data' };
  }

  // Nifty "units" bought with each lot's cash on its own purchase date.
  const niftyUnitsByHolding = holdings.map((h) => {
    const niftyAtPurchase = findFirstOnOrAfter(niftyPoints, h.purchaseDate, 'tradeDate');
    return niftyAtPurchase ? h.investedAmount / niftyAtPurchase.closingValue : null;
  });

  // Sample dates: every 7th Nifty trading day from the earliest purchase
  // to today (weekly resolution — dense enough for a smooth chart, cheap
  // enough for a live per-request computation).
  const sampleDates = niftyPoints.filter((_, i) => i % 7 === 0).map((p) => p.tradeDate);
  if (sampleDates[sampleDates.length - 1] < niftyPoints[niftyPoints.length - 1].tradeDate) {
    sampleDates.push(niftyPoints[niftyPoints.length - 1].tradeDate);
  }

  const points = sampleDates.map((date) => {
    let portfolioValue = 0;
    let niftyShadowValue = 0;
    holdings.forEach((h, i) => {
      if (h.purchaseDate > date) return;
      const navSeries = navSeriesByScheme.get(h.schemeCode) ?? [];
      const navAtDate = findFirstOnOrAfter(navSeries, date, 'navDate') ?? navSeries[navSeries.length - 1];
      if (navAtDate) portfolioValue += h.units * navAtDate.navValue;

      const niftyAtDate = findFirstOnOrAfter(niftyPoints, date, 'tradeDate') ?? niftyPoints[niftyPoints.length - 1];
      if (niftyUnitsByHolding[i] != null && niftyAtDate) niftyShadowValue += niftyUnitsByHolding[i] * niftyAtDate.closingValue;
    });
    return { date, portfolioValue, niftyShadowValue };
  });

  return { available: true, points };
}

// Category allocation: current value of each holding grouped by the
// scheme's category (reuses SchemeMaster, the same source of truth the
// rest of the app uses for category labels).
async function getPortfolioAllocation(userId) {
  const holdings = await PortfolioHolding.find({ userId }).lean();
  if (holdings.length === 0) {
    return { available: false, reason: 'no_holdings' };
  }

  const schemeCodes = [...new Set(holdings.map((h) => h.schemeCode))];
  const [schemes, latestNavs] = await Promise.all([
    SchemeMaster.find({ schemeCode: { $in: schemeCodes } }).lean(),
    NavHistory.aggregate([
      { $match: { schemeCode: { $in: schemeCodes } } },
      { $sort: { navDate: -1 } },
      { $group: { _id: '$schemeCode', navValue: { $first: '$navValue' } } },
    ]),
  ]);
  const categoryByScheme = new Map(schemes.map((s) => [s.schemeCode, s.category]));
  const navByScheme = new Map(latestNavs.map((n) => [n._id, n.navValue]));

  const totalsByCategory = new Map();
  let totalValue = 0;
  for (const h of holdings) {
    const navValue = navByScheme.get(h.schemeCode);
    if (navValue == null) continue;
    const value = h.units * navValue;
    const category = categoryByScheme.get(h.schemeCode) ?? 'Misc';
    totalsByCategory.set(category, (totalsByCategory.get(category) ?? 0) + value);
    totalValue += value;
  }

  const allocation = [...totalsByCategory.entries()]
    .map(([category, value]) => ({ category, value, pct: totalValue > 0 ? (value / totalValue) * 100 : 0 }))
    .sort((a, b) => b.value - a.value);

  return { available: true, totalValue, allocation };
}

async function removeHolding(userId, holdingId) {
  const result = await PortfolioHolding.deleteOne({ _id: holdingId, userId });
  if (result.deletedCount === 0) {
    throw new HttpError(404, 'Holding not found.');
  }
}

module.exports = {
  addHolding,
  addSipHoldings,
  listHoldings,
  removeHolding,
  getPortfolioXirr,
  getPortfolioHistory,
  getPortfolioAllocation,
};
