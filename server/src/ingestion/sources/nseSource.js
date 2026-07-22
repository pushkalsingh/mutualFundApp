const { fetchYahooCloseSeries } = require('../../utils/yahooChart');

// Real data source implementing the IngestionSource contract (see
// ../ingestionSource.interface.js). NSE India's own site doesn't offer a
// simple public historical-index API (it expects a browser session/cookies
// and can rate-limit non-browser clients), so this uses Yahoo Finance's
// unofficial chart endpoint for the ^NSEI ticker instead — free, no API
// key, but an undocumented third-party API that could change format
// without notice.
const NIFTY_TICKER = '%5ENSEI';

async function fetchNiftyHistory({ startDate, endDate }) {
  const points = await fetchYahooCloseSeries(NIFTY_TICKER, { startDate, endDate });
  return points.map((p) => ({ tradeDate: p.date, closingValue: p.close }));
}

module.exports = { fetchNiftyHistory };
