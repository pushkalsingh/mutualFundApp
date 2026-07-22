const IngestionMeta = require('../models/IngestionMeta');
const refreshStatus = require('../jobs/refreshStatus');
const holdingsRefreshStatus = require('../jobs/holdingsRefreshStatus');
const { runDailyRefresh } = require('../jobs/dailyRefreshJob');
const { runHoldingsRefresh } = require('../jobs/holdingsRefreshJob');
const HttpError = require('../utils/httpError');

async function getIngestionMeta() {
  const meta = await IngestionMeta.findOne().lean();
  return {
    source: meta?.source ?? null,
    seededAt: meta?.seededAt ?? null,
    refreshing: refreshStatus.isRefreshing() || holdingsRefreshStatus.isRefreshing(),
  };
}

// Fires the same real-data refresh the scheduler runs automatically, but
// on demand (the "Update to Latest Data" button) — NAV/Nifty AND holdings
// together, so one click brings everything current. Doesn't await
// completion — the request returns immediately and the frontend polls
// getIngestionMeta() for the `refreshing` flag to flip back to false once
// both finish (holdings takes longer; the flag stays true until it does).
function triggerRefresh() {
  if (refreshStatus.isRefreshing() || holdingsRefreshStatus.isRefreshing()) {
    throw new HttpError(409, 'A data refresh is already in progress.');
  }
  runDailyRefresh().catch(() => {
    // runDailyRefresh already logs and clears the in-progress flag itself.
  });
  runHoldingsRefresh().catch(() => {
    // runHoldingsRefresh already logs and clears the in-progress flag itself.
  });
}

module.exports = { getIngestionMeta, triggerRefresh };
