export interface FundStatsAvailable {
  available: true;
  schemeCode: number;
  schemeName: string;
  period: string;
  returnPct: number;
  alpha: number;
  beta: number;
  correlation: number;
  trackingError: number;
  trackingScore: number;
  currentNav: number;
  sharpeRatio: number | null;
  sortinoRatio: number | null;
  maxDrawdownPct: number | null;
  recoveryDays: number | null;
  upsideCapturePct: number | null;
  downsideCapturePct: number | null;
  categoryBenchmark: {
    benchmarkLabel: string;
    benchmarkReturnPct: number;
    categoryAlpha: number;
  } | null;
  computedAt: string;
}

export interface FundStatsUnavailable {
  available: false;
  reason: string;
  schemeCode: number;
  period: string;
}

export type FundStats = FundStatsAvailable | FundStatsUnavailable;
