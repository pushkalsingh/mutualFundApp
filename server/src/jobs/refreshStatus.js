// In-memory flag tracking whether a real-data refresh is currently running,
// so concurrent triggers (button double-click, scheduled run overlapping a
// manual one) are rejected instead of racing each other, and the frontend
// can show a spinner instead of guessing from timing.
let inProgress = false;

function isRefreshing() {
  return inProgress;
}

function setRefreshing(value) {
  inProgress = value;
}

module.exports = { isRefreshing, setRefreshing };
