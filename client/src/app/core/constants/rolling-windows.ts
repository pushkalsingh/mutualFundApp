// Mirrors server/src/config/constants.js ROLLING_WINDOW_DEFINITIONS.
export interface RollingWindowOption {
  key: string;
  label: string;
}

export const ROLLING_WINDOWS: readonly RollingWindowOption[] = [
  { key: '1y', label: '1Y' },
  { key: '3y', label: '3Y' },
  { key: '5y', label: '5Y' },
];

export const DEFAULT_ROLLING_WINDOW = '3y';
