function subtractMonths(date, months) {
  const d = new Date(date);
  d.setMonth(d.getMonth() - months);
  return d;
}

function addMonths(date, months) {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
}

function isWeekend(date) {
  const day = date.getDay();
  return day === 0 || day === 6;
}

// Series must be sorted ascending by the date field. Returns the first
// point on or after `targetDate` (interpretation of "first available trading
// day exactly N months prior" as "first on/after" the target — the doc's
// wording is slightly ambiguous; swapping to "nearest before" is a one-line
// change here if that interpretation is preferred later).
function findFirstOnOrAfter(series, targetDate, dateField) {
  return series.find((point) => point[dateField] >= targetDate) ?? null;
}

function latestPoint(series) {
  if (series.length === 0) return null;
  return series[series.length - 1];
}

module.exports = { subtractMonths, addMonths, isWeekend, findFirstOnOrAfter, latestPoint };
