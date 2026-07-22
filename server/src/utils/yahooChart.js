const httpGetJson = require('./httpGetJson');

// Shared helper for Yahoo Finance's unofficial chart endpoint — used both
// for the Nifty 50 index (../ingestion/sources/nseSource.js, ticker
// "%5ENSEI") and individual NSE-listed stocks (ticker "<SYMBOL>.NS", see
// ../ingestion/sources/growwStockSource.js). Free, no API key, but an
// undocumented third-party API that could change format without notice.
const YAHOO_CHART_BASE = 'https://query1.finance.yahoo.com/v8/finance/chart';

async function fetchYahooCloseSeries(ticker, { startDate, endDate }) {
  const period1 = Math.floor(startDate.getTime() / 1000);
  // +1 day so `endDate` itself is included (Yahoo's period2 is exclusive-ish at the boundary).
  const period2 = Math.floor(endDate.getTime() / 1000) + 24 * 60 * 60;
  const url = `${YAHOO_CHART_BASE}/${ticker}?period1=${period1}&period2=${period2}&interval=1d`;

  const json = await httpGetJson(url);
  const result = json?.chart?.result?.[0];
  if (!result || !Array.isArray(result.timestamp)) {
    throw new Error(`yahooChart: unexpected response shape for ticker "${ticker}"`);
  }

  const timestamps = result.timestamp;
  const closes = result.indicators?.quote?.[0]?.close ?? [];

  const points = [];
  for (let i = 0; i < timestamps.length; i += 1) {
    const close = closes[i];
    if (close == null) continue; // gaps for non-trading/partial days
    points.push({ date: new Date(timestamps[i] * 1000), close: Number(close.toFixed(2)) });
  }
  return points;
}

module.exports = { fetchYahooCloseSeries };
