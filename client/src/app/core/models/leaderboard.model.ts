export type LeaderboardKind = 'corrected' | 'risen' | 'following-market';

export interface LeaderboardRow {
  rank: number;
  schemeCode: number;
  schemeName: string;
  amcName: string;
  category: string;
  schemeType?: string;
  aumCr: number | null;
  returnPct: number;
  currentNav: number;
  trackingScore: number;
  niftyReturnPct: number;
  beatNifty: boolean;
}

export interface LeaderboardResult {
  kind: LeaderboardKind;
  period: string;
  asOf: string;
  niftyReturnPct: number;
  rows: LeaderboardRow[];
}
