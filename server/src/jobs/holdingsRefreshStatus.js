// Mirrors jobs/refreshStatus.js but tracks the (much slower, less
// frequent) holdings refresh separately from the NAV/Nifty refresh, since
// the two run independently and shouldn't block each other's status.
let inProgress = false;

function isRefreshing() {
  return inProgress;
}

function setRefreshing(value) {
  inProgress = value;
}

module.exports = { isRefreshing, setRefreshing };
