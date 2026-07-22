const httpGetJson = require('../../utils/httpGetJson');
const logger = require('../../utils/logger');

// Real data source implementing the IngestionSource contract (see
// ../ingestionSource.interface.js), backed by mfapi.in
// (https://www.mfapi.in), a free community API that mirrors AMFI's own
// daily NAV data as JSON — AMFI's own site only publishes a same-day flat
// file (NAVAll.txt) with no historical endpoint, so mfapi.in is the
// practical way to get a scheme's full NAV history without scraping and
// accumulating snapshots ourselves day by day.
const MFAPI_BASE = 'https://api.mfapi.in';

// Curated set of real, well-known Direct Plan / Growth Option Indian
// equity & hybrid schemes, one (or more) per category this app supports.
// Codes were resolved by searching mfapi.in's bulk scheme list
// (GET /mf) for each fund's current AMFI-registered name and picking its
// Direct+Growth entry. If AMFI/the AMC renames or discontinues a scheme,
// its code here will start 404ing — fetchSchemeMaster logs and skips any
// code it can't resolve rather than failing the whole run; replace the
// stale code with a fresh lookup against GET /mf when that happens.
const CURATED_SCHEME_CODES = [
  // Large Cap (8)
  119018, // HDFC Large Cap Fund
  120586, // ICICI Prudential Large Cap Fund (erstwhile Bluechip Fund)
  119598, // SBI Large Cap Fund
  118632, // Nippon India Large Cap Fund
  118825, // Mirae Asset Large Cap Fund
  120465, // Axis Large Cap Fund
  120656, // UTI Large Cap Fund
  119160, // Tata Large Cap Fund

  // Mid Cap (8)
  119775, // Kotak Midcap Fund
  120505, // Axis Midcap Fund
  118668, // Nippon India Growth Mid Cap Fund
  119071, // DSP Midcap Fund
  127042, // Motilal Oswal Midcap Fund
  140228, // Edelweiss Mid Cap Fund
  120403, // Invesco India Midcap Fund
  119178, // Tata Mid Cap Fund

  // Small Cap (8)
  125497, // SBI Small Cap Fund
  118778, // Nippon India Small Cap Fund
  130503, // HDFC Small Cap Fund
  125354, // Axis Small Cap Fund
  119212, // DSP Small Cap Fund
  120828, // quant Small Cap Fund
  145206, // Tata Small Cap Fund
  146130, // Canara Robeco Small Cap Fund

  // Flexi Cap (9, incl. one deliberately young fund below)
  122639, // Parag Parikh Flexi Cap Fund
  118955, // HDFC Flexi Cap Fund
  120662, // UTI Flexi Cap Fund
  120166, // Kotak Flexicap Fund
  133839, // PGIM India Flexi Cap Fund
  118535, // Franklin India Flexi Cap Fund
  120492, // JM Flexicap Fund
  119292, // Union Flexi Cap Fund

  // ELSS (6)
  120503, // Axis ELSS Tax Saver Fund
  135781, // Mirae Asset ELSS Tax Saver Fund
  119060, // HDFC ELSS Tax Saver Fund
  119773, // Kotak ELSS Tax Saver Fund
  119242, // DSP ELSS Tax Saver Fund
  120847, // quant ELSS Tax Saver Fund

  // Technology (5)
  120594, // ICICI Prudential Technology Fund
  120539, // Aditya Birla Sun Life Digital India Fund
  135800, // Tata Digital India Fund
  120578, // SBI Technology Opportunities Fund
  118537, // Franklin India Technology Fund

  // Pharma & Healthcare (6)
  118759, // Nippon India Pharma Fund
  119783, // SBI Healthcare Opportunities Fund
  135810, // Tata India Pharma & Healthcare Fund
  147409, // Aditya Birla Sun Life Pharma and Healthcare Fund
  120782, // UTI Healthcare Fund
  143783, // Mirae Asset Healthcare Fund

  // Power & Energy (5)
  119028, // DSP Natural Resources and New Energy Fund
  135813, // Tata Resources & Energy Fund
  118763, // Nippon India Power & Infra Fund
  120621, // ICICI Prudential Infrastructure Fund
  119514, // Aditya Birla Sun Life Infrastructure Fund

  // Sectoral-Thematic (8) — banking/consumption/MNC/FMCG themes, i.e.
  // sectoral funds outside the specific Technology/Pharma/Power buckets
  120244, // ICICI Prudential Banking and Financial Services Fund
  118589, // Nippon India Banking & Financial Services Fund
  133859, // SBI Banking & Financial Services Fund
  125597, // Aditya Birla Sun Life Banking and Financial Services Fund
  135805, // Tata India Consumer Fund
  119646, // Aditya Birla Sun Life MNC Fund
  120587, // ICICI Prudential FMCG Fund
  120575, // SBI Consumption Opportunities Fund

  // Hybrid (6)
  120377, // ICICI Prudential Balanced Advantage Fund
  119062, // HDFC Hybrid Equity Fund
  119609, // SBI Equity Hybrid Fund
  120251, // ICICI Prudential Equity & Debt Fund
  118272, // Canara Robeco Equity Hybrid Fund
  118968, // HDFC Balanced Advantage Fund

  // Multi Asset (7)
  120334, // ICICI Prudential Multi-Asset Fund
  119131, // HDFC Multi-Asset Fund
  119843, // SBI Multi Asset Allocation Fund
  120524, // Axis Multi Asset Allocation Fund
  120821, // quant Multi Asset Allocation Fund
  148053, // Tata Multi Asset Allocation Fund
  148457, // Nippon India Multi Asset Allocation Fund

  120046, // HSBC Flexi Cap Fund
];

// Maps AMFI's free-text scheme_category (as surfaced by mfapi.in's meta)
// to this app's CATEGORIES enum. AMFI's scheme_category is coarse for
// sector/thematic funds — Technology, Pharma, and Power/Energy funds are
// all just "Equity Scheme - Sectoral/ Thematic" with no theme field, so
// the specific theme is inferred from the scheme name instead (reliable
// for a small curated list we've hand-verified; not a general-purpose
// classifier). "Multi Asset Allocation" is checked before the generic
// "Hybrid" fallback since AMFI files it under "Hybrid Scheme - ...".
function mapCategory(schemeCategory, schemeName) {
  const c = (schemeCategory || '').toLowerCase();
  const n = (schemeName || '').toLowerCase();

  if (c.includes('multi asset')) return 'Multi Asset';
  if (c.includes('large cap')) return 'Large Cap';
  if (c.includes('mid cap')) return 'Mid Cap';
  if (c.includes('small cap')) return 'Small Cap';
  if (c.includes('flexi cap')) return 'Flexi Cap';
  if (c.includes('elss')) return 'ELSS';
  if (c.includes('sectoral') || c.includes('thematic')) {
    if (/tech|digital/.test(n)) return 'Technology';
    if (/pharma|health/.test(n)) return 'Pharma & Healthcare';
    if (/energy|power|natural resources|infrastructure/.test(n)) return 'Power & Energy';
    return 'Sectoral-Thematic';
  }
  if (c.startsWith('hybrid')) return 'Hybrid';
  // Anything else (debt, solution-oriented, index/ETF, FoF, etc.) — keeps
  // the fund visible/searchable instead of silently dropping it.
  return 'Misc';
}

// mfapi.in NAV dates are "DD-MM-YYYY".
function parseMfApiDate(ddmmyyyy) {
  const [day, month, year] = ddmmyyyy.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

// mfapi.in scheme names are verbose plan/option-qualified AMFI strings
// (e.g. "HDFC Large Cap Fund - Growth Option - Direct Plan", or
// "Nippon India Pharma Fund - Direct Plan Growth Plan - Growth Option"
// where qualifiers run together without a dash between every one of
// them). Strip the whole trailing run of qualifier tokens in one pass —
// stripping them individually can leave a stray "Growth Plan" behind when
// two qualifiers aren't dash-separated — since planType/optionType are
// already tracked as separate fields.
const TRAILING_QUALIFIER_RE = /(\s*-?\s*(Direct Plan|Regular Plan|Growth Plan|Growth Option|Direct Growth|Growth|Direct|Regular|IDCW)\b)+$/i;

function cleanSchemeName(rawName) {
  return rawName
    .replace(TRAILING_QUALIFIER_RE, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s*-\s*$/, '')
    .trim();
}

let cachedDetails = null;

const REQUEST_DELAY_MS = 100;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function loadSchemeDetails() {
  if (cachedDetails) return cachedDetails;
  const details = [];
  for (const schemeCode of CURATED_SCHEME_CODES) {
    // eslint-disable-next-line no-await-in-loop
    const raw = await httpGetJson(`${MFAPI_BASE}/mf/${schemeCode}`).catch((err) => {
      logger.warn(`amfiSource: failed to fetch scheme ${schemeCode}: ${err.message}`);
      return null;
    });
    if (!raw || !raw.meta || !Array.isArray(raw.data) || raw.data.length === 0) {
      logger.warn(`amfiSource: no usable data for scheme ${schemeCode}, skipping`);
      // eslint-disable-next-line no-await-in-loop
      await sleep(REQUEST_DELAY_MS);
      continue;
    }
    const category = mapCategory(raw.meta.scheme_category, raw.meta.scheme_name);
    details.push({ schemeCode, meta: raw.meta, data: raw.data, category });
    // Small delay between requests — this curated list is now ~75 codes,
    // and mfapi.in is a free community service worth not hammering.
    // eslint-disable-next-line no-await-in-loop
    await sleep(REQUEST_DELAY_MS);
  }
  cachedDetails = details;
  return details;
}

async function fetchSchemeMaster() {
  const details = await loadSchemeDetails();
  return details.map(({ schemeCode, meta, data, category }) => {
    // mfapi.in's data array is sorted newest-first; the oldest entry is
    // the earliest NAV record mfapi.in has for this scheme. AMFI doesn't
    // expose a true scheme inception date via this API, so this is used
    // as a launch-date proxy — for nearly all curated schemes it's early
    // 2013 (mfapi.in's history horizon), well past the 6-month cutoff, so
    // most don't get excluded by the "insufficient history" rule the way
    // the synthetic sample data's deliberately-young fund does. A few
    // newer funds in this list (e.g. small/mid-cap entrants from 2014+)
    // do have shorter real histories, which is fine — that's genuine data.
    const oldest = data[data.length - 1];
    return {
      schemeCode,
      schemeName: cleanSchemeName(meta.scheme_name),
      amcName: meta.fund_house,
      category,
      planType: 'Direct',
      optionType: 'Growth',
      launchDate: parseMfApiDate(oldest.date),
      schemeType: meta.scheme_type,
    };
  });
}

async function fetchNavHistory({ schemeCode, startDate, endDate }) {
  const details = await loadSchemeDetails();
  const entry = details.find((d) => d.schemeCode === schemeCode);
  if (!entry) return [];
  return entry.data
    .map((point) => ({ navDate: parseMfApiDate(point.date), navValue: Number(point.nav) }))
    .filter((point) => Number.isFinite(point.navValue) && point.navDate >= startDate && point.navDate <= endDate)
    .sort((a, b) => a.navDate - b.navDate);
}

module.exports = { fetchSchemeMaster, fetchNavHistory, CURATED_SCHEME_CODES, mapCategory, cleanSchemeName };
