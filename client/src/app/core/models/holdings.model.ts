export type CapCategory = 'Large Cap' | 'Mid Cap' | 'Small Cap' | 'Unknown';
export type StockTrend = 'Rising' | 'Falling' | 'Flat' | 'Unknown';

export interface HoldingRow {
  companyName: string;
  sectorName: string | null;
  corpusPercent: number;
  capCategory: CapCategory;
  marketCapCr: number | null;
  currentPrice: number | null;
  sixMonthReturnPct: number | null;
  trend: StockTrend;
}

export interface FundHoldingsAvailable {
  available: true;
  schemeCode: number;
  portfolioDate: string | null;
  fetchedAt: string;
  holdings: HoldingRow[];
}

export interface FundHoldingsUnavailable {
  available: false;
  schemeCode: number;
}

export type FundHoldings = FundHoldingsAvailable | FundHoldingsUnavailable;
