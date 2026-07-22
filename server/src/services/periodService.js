const HttpError = require('../utils/httpError');
const { subtractMonths } = require('../utils/dateUtils');
const { PERIOD_DEFINITIONS, DEFAULT_PERIOD, ROLLING_WINDOW_DEFINITIONS } = require('../config/constants');

// Resolves a period query string (e.g. "6m") against `analysisDate` into
// {startDate, endDate, label}. Every route/analytics call funnels through
// this single function so adding custom date ranges later is additive:
// extend PERIOD_DEFINITIONS (or add a YYYY-MM-DD_YYYY-MM-DD branch here) —
// no controller or schema redesign needed.
function resolvePeriod(periodQuery, analysisDate) {
  const key = String(periodQuery ?? DEFAULT_PERIOD).toLowerCase();
  const definition = PERIOD_DEFINITIONS[key];
  if (!definition) {
    throw new HttpError(400, `Unsupported period "${periodQuery}"`);
  }
  const endDate = new Date(analysisDate);
  const startDate = subtractMonths(endDate, definition.months);
  return { startDate, endDate, label: definition.label };
}

function listPeriods() {
  return Object.entries(PERIOD_DEFINITIONS).map(([key, def]) => ({ key, label: def.label }));
}

function listRollingWindows() {
  return Object.entries(ROLLING_WINDOW_DEFINITIONS).map(([key, def]) => ({ key, label: def.label }));
}

module.exports = { resolvePeriod, listPeriods, listRollingWindows };
