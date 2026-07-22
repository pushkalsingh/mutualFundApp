const FundHoldings = require('../models/FundHoldings');
const SchemeMaster = require('../models/SchemeMaster');
const HttpError = require('../utils/httpError');
const holdingsService = require('./holdingsService');

// Module C's "Portfolio Overlap Matrix": mathematically computes common
// stock holdings across 2+ selected funds to highlight hidden
// concentration — the standard definition (used by most overlap-checker
// tools) is, for each pair of funds, sum the *smaller* of the two weights
// for every stock both funds hold. 100% would mean identical portfolios;
// 0% means no shared holdings at all.
async function getOverlapMatrix(schemeCodes) {
  const codes = [...new Set(schemeCodes)];
  if (codes.length < 2) {
    throw new HttpError(400, 'Overlap analysis needs at least 2 distinct scheme codes');
  }

  const [schemes, holdingsDocs] = await Promise.all([
    SchemeMaster.find({ schemeCode: { $in: codes } }).lean(),
    FundHoldings.find({ schemeCode: { $in: codes } }).lean(),
  ]);
  const schemeByCode = new Map(schemes.map((s) => [s.schemeCode, s]));
  const holdingsByCode = new Map(holdingsDocs.map((d) => [d.schemeCode, d.holdings]));

  const funds = codes.map((code) => ({
    schemeCode: code,
    schemeName: schemeByCode.get(code)?.schemeName ?? `Scheme ${code}`,
    available: holdingsByCode.has(code),
  }));

  const weightMaps = codes.map((code) => {
    const holdings = holdingsByCode.get(code) ?? [];
    return new Map(holdings.map((h) => [h.companyName, h.corpusPercent]));
  });

  const matrix = codes.map((_, i) =>
    codes.map((_, j) => {
      if (i === j) return 100;
      const a = weightMaps[i];
      const b = weightMaps[j];
      if (a.size === 0 || b.size === 0) return null;
      let overlap = 0;
      for (const [company, weightA] of a) {
        if (b.has(company)) overlap += Math.min(weightA, b.get(company));
      }
      return Math.round(overlap * 100) / 100;
    }),
  );

  const withHoldings = weightMaps.filter((m) => m.size > 0);
  const commonHoldings =
    withHoldings.length >= 2
      ? [...withHoldings[0].keys()].filter((company) => withHoldings.every((m) => m.has(company)))
      : [];

  return { funds, matrix, commonHoldings };
}

// Approximate Nifty 50 sector weights (NSE's own sector classification),
// a point-in-time snapshot — NSE rebalances the index semi-annually and
// there's no free live feed for sector weights, so this is a static
// reference value, clearly labeled as indicative rather than fabricated
// as "live". Source: NSE Nifty 50 factsheet sector breakdown, ~Jul 2026.
const NIFTY50_SECTOR_WEIGHTS_PCT = {
  'Financial Services': 37.68,
  'Oil & Gas': 10.0,
  IT: 8.84,
  Automobiles: 6.96,
  'Consumer Goods': 5.9,
  Telecommunication: 4.56,
};

// Our holdings scrape uses a GICS-style sector taxonomy (see
// growwHoldingsSource.js) that doesn't map 1:1 onto NSE's own
// classification above — this is a best-effort bucketing for a
// *directional* comparison only, not an exact reconciliation.
const SECTOR_TO_NIFTY_BUCKET = {
  Financial: 'Financial Services',
  Technology: 'IT',
  'Energy & Utilities': 'Oil & Gas',
  'Consumer Discretionary': 'Automobiles',
  'Consumer Staples': 'Consumer Goods',
};

// Module C's "Sector Allocation & Concentration" + "Market Cap
// Classification": aggregates one fund's scraped top-holdings by sector
// and by market-cap bucket. Percentages only cover what the fund's top
// holdings disclosure includes (typically the largest ~60-90% of the
// portfolio, not 100%) — the remainder is reported as "Other" rather than
// silently assumed to be zero.
async function getAllocationBreakdown(schemeCode) {
  const [scheme, holdingsResult] = await Promise.all([
    SchemeMaster.findOne({ schemeCode }).lean(),
    holdingsService.getHoldings(schemeCode),
  ]);
  if (!scheme) {
    throw new HttpError(404, `Unknown scheme code ${schemeCode}`);
  }
  if (!holdingsResult.available) {
    return { available: false, schemeCode, schemeName: scheme.schemeName };
  }

  const { holdings } = holdingsResult;
  const sectorMap = new Map();
  const capMap = new Map();
  let scrapedTotalPct = 0;
  for (const h of holdings) {
    sectorMap.set(h.sectorName, (sectorMap.get(h.sectorName) ?? 0) + h.corpusPercent);
    capMap.set(h.capCategory, (capMap.get(h.capCategory) ?? 0) + h.corpusPercent);
    scrapedTotalPct += h.corpusPercent;
  }
  const otherPct = Math.max(0, 100 - scrapedTotalPct);

  const sectorAllocation = [...sectorMap.entries()]
    .map(([sector, pct]) => ({ sector, pct: Math.round(pct * 100) / 100 }))
    .sort((a, b) => b.pct - a.pct);
  const top5ConcentrationPct =
    Math.round(sectorAllocation.slice(0, 5).reduce((sum, s) => sum + s.pct, 0) * 100) / 100;

  const capAllocation = [...capMap.entries()]
    .map(([cap, pct]) => ({ cap, pct: Math.round(pct * 100) / 100 }))
    .sort((a, b) => b.pct - a.pct);
  if (otherPct > 0.5) {
    capAllocation.push({ cap: 'Other / Not in Top Holdings', pct: Math.round(otherPct * 100) / 100 });
  }

  const benchmarkComparison = Object.entries(NIFTY50_SECTOR_WEIGHTS_PCT).map(([bucket, niftyPct]) => {
    const fundPct = sectorAllocation
      .filter((s) => SECTOR_TO_NIFTY_BUCKET[s.sector] === bucket)
      .reduce((sum, s) => sum + s.pct, 0);
    return {
      bucket,
      fundPct: Math.round(fundPct * 100) / 100,
      niftyPct,
      overweightPct: Math.round((fundPct - niftyPct) * 100) / 100,
    };
  });

  return {
    available: true,
    schemeCode,
    schemeName: scheme.schemeName,
    portfolioDate: holdingsResult.portfolioDate,
    sectorAllocation,
    top5ConcentrationPct,
    capAllocation,
    benchmarkComparison,
  };
}

module.exports = { getOverlapMatrix, getAllocationBreakdown };
