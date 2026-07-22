export interface PortfolioHoldingRow {
  id: string;
  schemeCode: number;
  schemeName: string;
  investedAmount: number;
  purchaseDate: string;
  purchaseNav: number;
  units: number;
  currentNav: number | null;
  currentNavDate: string | null;
  currentValue: number | null;
  gainLoss: number | null;
  gainLossPct: number | null;
}

export interface PortfolioSummary {
  totalInvested: number;
  totalCurrentValue: number;
  totalGainLoss: number;
  totalGainLossPct: number;
}

export interface PortfolioResult {
  holdings: PortfolioHoldingRow[];
  summary: PortfolioSummary;
}

export interface AddHoldingRequest {
  schemeCode: number;
  investedAmount: number;
  purchaseDate: string;
}

export interface AddSipRequest {
  schemeCode: number;
  sipAmount: number;
  startDate: string;
  endDate?: string;
  dayOfMonth?: number;
}

export interface PortfolioXirrAvailable {
  available: true;
  xirrPct: number | null;
  currentValue: number;
  asOfDate: string;
}

export interface PortfolioXirrUnavailable {
  available: false;
  reason: string;
}

export type PortfolioXirr = PortfolioXirrAvailable | PortfolioXirrUnavailable;

export interface PortfolioHistoryPoint {
  date: string;
  portfolioValue: number;
  niftyShadowValue: number;
}

export interface PortfolioHistoryAvailable {
  available: true;
  points: PortfolioHistoryPoint[];
}

export interface PortfolioHistoryUnavailable {
  available: false;
  reason: string;
}

export type PortfolioHistory = PortfolioHistoryAvailable | PortfolioHistoryUnavailable;

export interface PortfolioAllocationEntry {
  category: string;
  value: number;
  pct: number;
}

export interface PortfolioAllocationAvailable {
  available: true;
  totalValue: number;
  allocation: PortfolioAllocationEntry[];
}

export interface PortfolioAllocationUnavailable {
  available: false;
  reason: string;
}

export type PortfolioAllocation = PortfolioAllocationAvailable | PortfolioAllocationUnavailable;
