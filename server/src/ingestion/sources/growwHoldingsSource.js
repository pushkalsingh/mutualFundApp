const https = require('https');
const httpGetJson = require('../../utils/httpGetJson');
const logger = require('../../utils/logger');

// Best-effort portfolio-holdings source, backed by scraping structured
// data out of Groww's (groww.in) server-rendered mutual fund pages.
//
// IMPORTANT CAVEATS (read before touching this file):
// - This is NOT an official or documented API. AMFI/SEBI don't publish
//   portfolio holdings through any unified feed — each AMC discloses them
//   independently, in inconsistent formats, so there's no clean free
//   alternative. Groww happens to embed a clean per-scheme `holdings`
//   array in the Next.js page-data blob (`__NEXT_DATA__`) their site
//   ships to render the page, keyed by the same AMFI scheme_code we
//   already use elsewhere in this app.
// - This can break without notice if Groww changes their frontend
//   framework or page structure — there's no stability guarantee the way
//   there is with a published API.
// - Groww's site terms likely don't authorize automated reuse of this
//   data beyond personal viewing. This is included because it was
//   explicitly requested with that tradeoff acknowledged; reconsider
//   before using this app's holdings data for anything beyond local/
//   personal use.
// - Holdings are disclosed monthly (SEBI mandate), not daily like NAV, so
//   this refreshes on a much slower cadence than the rest of the app.
const SEARCH_URL = 'https://groww.in/v1/api/search/v3/query/global/st_p_query';
const FUND_PAGE_BASE = 'https://groww.in/mutual-funds';
const MAX_SLUG_CANDIDATES = 5;

function httpGetText(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      { timeout: 20000, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; MutualFundAnalyzer/1.0)' } },
      (res) => {
        if (res.statusCode && res.statusCode >= 400) {
          res.resume();
          reject(new Error(`GET ${url} failed with status ${res.statusCode}`));
          return;
        }
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => resolve(body));
      },
    );
    req.on('timeout', () => req.destroy(new Error(`GET ${url} timed out`)));
    req.on('error', reject);
  });
}

// Groww's search endpoint has an odd quirk: querying with a trailing
// "Fund" often returns zero results even for funds that are definitely
// indexed (e.g. "ICICI Prudential Technology Fund" → no results, but
// "ICICI Prudential Technology" → the right match). Trying both the full
// name and the name with a trailing "Fund" stripped roughly doubles the
// hit rate. Since a shorter query can also surface a *different*,
// similarly-named fund as the top result, every candidate this returns
// still gets verified against the real scheme_code before being trusted
// (see fetchHoldings) — this function only widens the net.
function buildQueryVariants(schemeName) {
  const variants = [schemeName];
  const withoutFundSuffix = schemeName.replace(/\s+Fund\s*$/i, '').trim();
  if (withoutFundSuffix && withoutFundSuffix !== schemeName) {
    variants.push(withoutFundSuffix);
  }
  return variants;
}

async function searchCandidateSlugs(schemeName) {
  const seen = new Set();
  const candidates = [];
  for (const variant of buildQueryVariants(schemeName)) {
    const url = `${SEARCH_URL}?query=${encodeURIComponent(variant)}`;
    // eslint-disable-next-line no-await-in-loop
    const json = await httpGetJson(url).catch(() => null);
    const results = json?.data?.content ?? [];
    for (const r of results) {
      const isSchemeMatch = r.entity_type === 'Scheme' && typeof r.search_id === 'string';
      const isDirectGrowth = isSchemeMatch && /direct/i.test(r.search_id) && /growth/i.test(r.search_id);
      if (isDirectGrowth && !seen.has(r.search_id)) {
        seen.add(r.search_id);
        candidates.push(r.search_id);
      }
    }
    if (candidates.length >= MAX_SLUG_CANDIDATES) break;
  }
  return candidates;
}

function extractNextData(html) {
  const match = html.match(/<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s);
  if (!match) return null;
  try {
    return JSON.parse(match[1]);
  } catch {
    return null;
  }
}

async function fetchHoldingsForSlug(slug) {
  const html = await httpGetText(`${FUND_PAGE_BASE}/${slug}`);
  const data = extractNextData(html);
  const sd = data?.props?.pageProps?.mfServerSideData;
  if (!sd || !Array.isArray(sd.holdings)) return null;
  return { schemeCode: Number(sd.scheme_code), rawHoldings: sd.holdings };
}

// Resolves a scheme to its Groww holdings, verifying the page we land on
// is actually the right scheme (by cross-checking scheme_code) rather
// than trusting the search result's title match alone.
async function fetchHoldings({ schemeCode, schemeName }) {
  const candidates = await searchCandidateSlugs(schemeName).catch((err) => {
    logger.warn(`growwHoldingsSource: search failed for "${schemeName}": ${err.message}`);
    return [];
  });

  for (const slug of candidates) {
    // eslint-disable-next-line no-await-in-loop
    const result = await fetchHoldingsForSlug(slug).catch((err) => {
      logger.warn(`growwHoldingsSource: fetch failed for slug "${slug}": ${err.message}`);
      return null;
    });
    if (result && result.schemeCode === schemeCode) {
      // Only real equity constituents count as "held companies" — Groww
      // also lists cash/repo/debt instrument lines under nature CASH/DEBT.
      const equityHoldings = result.rawHoldings.filter((h) => h.nature_name === 'EQUITY');
      const top10 = equityHoldings
        .slice()
        .sort((a, b) => b.corpus_per - a.corpus_per)
        .slice(0, 10)
        .map((h) => ({
          companyName: h.company_name,
          sectorName: h.sector_name ?? null,
          corpusPercent: h.corpus_per,
          stockSearchId: h.stock_search_id ?? null,
        }));
      const portfolioDate = result.rawHoldings[0]?.portfolio_date ? new Date(result.rawHoldings[0].portfolio_date) : null;
      return { holdings: top10, portfolioDate };
    }
  }
  logger.warn(`growwHoldingsSource: could not resolve a matching Groww page for scheme ${schemeCode} ("${schemeName}")`);
  return null;
}

module.exports = { fetchHoldings };
