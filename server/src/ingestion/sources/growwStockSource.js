const https = require('https');
const logger = require('../../utils/logger');
const { fetchYahooCloseSeries } = require('../../utils/yahooChart');
const { subtractMonths } = require('../../utils/dateUtils');
const { pctReturn } = require('../../analytics/math');

// Per-stock market data, layered on the same undocumented Groww page
// pattern as growwHoldingsSource.js (read that file's caveats — they
// apply here too, now against Groww's *stock* pages instead of fund
// pages: no stability guarantee, likely outside their ToS for reuse
// beyond personal viewing, could break without notice).
const STOCK_PAGE_BASE = 'https://groww.in/stocks';
const HISTORY_WINDOW_MONTHS = 6;

// Approximate market-cap classification thresholds (₹ Crores). AMFI's
// actual Large/Mid/Small Cap categories are a bi-annual *rank* (top 100 /
// next 150 / rest by market cap), published as a periodic list — not a
// fixed rupee cutoff. These thresholds are a commonly-used approximation,
// good for "roughly right" but not the official classification.
const LARGE_CAP_THRESHOLD_CR = 50000;
const MID_CAP_THRESHOLD_CR = 15000;

// Bands for the simple Rising/Falling/Flat label derived from 6-month
// price return — not a technical/statistical trend signal, just a
// human-readable bucket for a plain percentage.
const TREND_THRESHOLD_PCT = 5;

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

function extractNextData(html) {
  const match = html.match(/<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s);
  if (!match) return null;
  try {
    return JSON.parse(match[1]);
  } catch {
    return null;
  }
}

// Parses Groww's formatted market cap string, e.g. "₹4,40,998Cr" -> 440998
// (in ₹ Crores). Defensive about a "Lakh Cr" suffix some very large
// companies could in principle use, though not observed in practice.
function parseMarketCapCr(rawValue) {
  if (!rawValue || typeof rawValue !== 'string') return null;
  const isLakhCr = /lakh\s*cr/i.test(rawValue);
  const numeric = Number(rawValue.replace(/[^\d.]/g, ''));
  if (!Number.isFinite(numeric)) return null;
  return isLakhCr ? numeric * 100000 : numeric;
}

function classifyCapCategory(marketCapCr) {
  if (marketCapCr == null) return 'Unknown';
  if (marketCapCr >= LARGE_CAP_THRESHOLD_CR) return 'Large Cap';
  if (marketCapCr >= MID_CAP_THRESHOLD_CR) return 'Mid Cap';
  return 'Small Cap';
}

function classifyTrend(sixMonthReturnPct) {
  if (sixMonthReturnPct == null) return 'Unknown';
  if (sixMonthReturnPct > TREND_THRESHOLD_PCT) return 'Rising';
  if (sixMonthReturnPct < -TREND_THRESHOLD_PCT) return 'Falling';
  return 'Flat';
}

async function fetchStockSnapshot(stockSearchId) {
  const html = await httpGetText(`${STOCK_PAGE_BASE}/${stockSearchId}`);
  const data = extractNextData(html);
  const stockData = data?.props?.pageProps?.stockData;
  const header = stockData?.header;
  if (!header || !header.nseScriptCode) {
    logger.warn(`growwStockSource: no usable header/ticker for "${stockSearchId}", skipping`);
    return null;
  }

  const marketCapEntry = (stockData.fundamentals ?? []).find((f) => /market cap/i.test(f.name ?? ''));
  const marketCapCr = parseMarketCapCr(marketCapEntry?.value);

  const livePriceData = data?.props?.pageProps?.livePriceData ?? {};
  const priceEntry = livePriceData[header.nseScriptCode] ?? Object.values(livePriceData)[0];
  const currentPrice = priceEntry?.ltp ?? priceEntry?.close ?? null;

  const endDate = new Date();
  const startDate = subtractMonths(endDate, HISTORY_WINDOW_MONTHS);
  const history = await fetchYahooCloseSeries(`${header.nseScriptCode}.NS`, { startDate, endDate }).catch((err) => {
    logger.warn(`growwStockSource: Yahoo history failed for "${header.nseScriptCode}.NS": ${err.message}`);
    return [];
  });

  const sixMonthReturnPct = history.length >= 2 ? pctReturn(history[0].close, history[history.length - 1].close) : null;

  return {
    stockSearchId,
    companyName: header.displayName ?? header.shortName ?? null,
    nseSymbol: header.nseScriptCode,
    isin: header.isin ?? null,
    marketCapCr,
    capCategory: classifyCapCategory(marketCapCr),
    currentPrice,
    sixMonthReturnPct,
    trend: classifyTrend(sixMonthReturnPct),
  };
}

module.exports = { fetchStockSnapshot };
