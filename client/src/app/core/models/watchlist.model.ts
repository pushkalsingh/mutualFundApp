export interface WatchlistEntry {
  schemeCode: number;
  schemeName: string;
  addedAt: string;
  category: string | null;
  amcName: string | null;
  aumCr: number | null;
  period: string;
  returnPct: number | null;
  alpha: number | null;
  currentNav: number | null;
}
