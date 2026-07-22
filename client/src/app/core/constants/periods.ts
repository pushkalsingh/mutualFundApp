// Mirrors server/src/config/constants.js PERIOD_DEFINITIONS. Kept as a
// static constant (like categories.ts) rather than fetched from
// GET /api/periods since this list changes about as often as the app's
// code does — same tradeoff already made for CATEGORIES.
export interface PeriodOption {
  key: string;
  label: string;
}

export const PERIODS: readonly PeriodOption[] = [
  { key: '1m', label: '1M' },
  { key: '3m', label: '3M' },
  { key: '6m', label: '6M' },
  { key: '1y', label: '1Y' },
];

export const DEFAULT_PERIOD = '6m';
