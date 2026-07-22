const NavHistory = require('../models/NavHistory');
const SchemeMaster = require('../models/SchemeMaster');
const HttpError = require('../utils/httpError');
const { findFirstOnOrAfter } = require('../utils/dateUtils');
const { xirr } = require('../analytics/xirr');

// Module A's "SIP & XIRR Simulator": simulates a recurring monthly
// investment into a real fund using its actual historical NAV on each
// installment date, then solves for the annualized XIRR across the whole
// cash-flow stream — the honest way to measure SIP performance, since
// simple point-to-point return ignores that most of the money went in
// partway through the window.
async function simulateSip(schemeCode, { amount, startDate, endDate, dayOfMonth = 1 }) {
  if (!(amount > 0)) {
    throw new HttpError(400, 'SIP amount must be a positive number');
  }
  const scheme = await SchemeMaster.findOne({ schemeCode }).lean();
  if (!scheme) {
    throw new HttpError(404, `Unknown scheme code ${schemeCode}`);
  }

  const navPoints = await NavHistory.find({ schemeCode, navDate: { $gte: startDate, $lte: endDate } })
    .sort({ navDate: 1 })
    .lean();
  if (navPoints.length < 2) {
    return { available: false, reason: 'insufficient_history', schemeCode, schemeName: scheme.schemeName };
  }

  const installmentDates = [];
  let cursor = new Date(Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), dayOfMonth));
  if (cursor < startDate) cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  while (cursor <= endDate) {
    installmentDates.push(new Date(cursor));
    cursor = new Date(cursor);
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }

  const cashFlows = [];
  const installments = [];
  let totalUnits = 0;
  let totalInvested = 0;
  for (const date of installmentDates) {
    const navPoint = findFirstOnOrAfter(navPoints, date, 'navDate');
    if (!navPoint) continue; // installment date falls after the last available NAV
    const units = amount / navPoint.navValue;
    totalUnits += units;
    totalInvested += amount;
    cashFlows.push({ date: navPoint.navDate, amount: -amount });
    installments.push({ date: navPoint.navDate, navValue: navPoint.navValue, units });
  }

  if (installments.length === 0) {
    return { available: false, reason: 'no_installments_in_range', schemeCode, schemeName: scheme.schemeName };
  }

  const latestNav = navPoints[navPoints.length - 1];
  const currentValue = totalUnits * latestNav.navValue;
  cashFlows.push({ date: latestNav.navDate, amount: currentValue });

  const rate = xirr(cashFlows);

  return {
    available: true,
    schemeCode,
    schemeName: scheme.schemeName,
    sipAmount: amount,
    dayOfMonth,
    installmentCount: installments.length,
    totalInvested,
    currentValue,
    absoluteGainPct: ((currentValue - totalInvested) / totalInvested) * 100,
    xirrPct: rate != null ? rate * 100 : null,
    firstInstallmentDate: installments[0].date,
    lastInstallmentDate: installments[installments.length - 1].date,
    asOfDate: latestNav.navDate,
  };
}

module.exports = { simulateSip };
