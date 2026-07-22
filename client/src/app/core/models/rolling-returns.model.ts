export interface RollingReturnPoint {
  startDate: string;
  endDate: string;
  returnPct: number;
  beatBenchmark: boolean | null;
}

export interface RollingReturnsAvailable {
  available: true;
  schemeCode: number;
  schemeName: string;
  window: string;
  count: number;
  avgReturnPct: number;
  medianReturnPct: number;
  minReturnPct: number;
  maxReturnPct: number;
  stdDevPct: number;
  pctPositive: number;
  pctBeatBenchmark: number | null;
  points: RollingReturnPoint[];
}

export interface RollingReturnsUnavailable {
  available: false;
  reason: string;
  schemeCode: number;
  schemeName: string;
  window: string;
}

export type RollingReturns = RollingReturnsAvailable | RollingReturnsUnavailable;
