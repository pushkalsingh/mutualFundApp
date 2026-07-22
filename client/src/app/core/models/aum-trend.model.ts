export interface AumTrendPoint {
  date: string;
  aumCr: number;
}

export interface AumTrendAvailable {
  available: true;
  schemeCode: number;
  schemeName: string;
  points: AumTrendPoint[];
  latestAumCr: number;
  trackingSince: string;
  changePct: number | null;
}

export interface AumTrendUnavailable {
  available: false;
  schemeCode: number;
  schemeName: string;
}

export type AumTrend = AumTrendAvailable | AumTrendUnavailable;
