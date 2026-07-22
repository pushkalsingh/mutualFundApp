export interface TestPortfolioHolding {
  schemeCode: number;
  schemeName: string;
  amount: number;
}

export interface TestPortfolio {
  _id: string;
  name: string;
  holdings: TestPortfolioHolding[];
  createdAt: string;
  updatedAt: string;
}

export type ScenarioKey = 'rise' | 'flat' | 'correction';
export type HorizonKey = '6m' | '1y' | '3y';

export interface ScenarioHorizonResult {
  projectedValue: number;
  gainLoss: number;
  gainLossPct?: number;
}

export interface HoldingProjection {
  schemeCode: number;
  schemeName: string;
  amount: number;
  beta: number;
  alpha: number;
  usedFallback: boolean;
  byScenario: Record<ScenarioKey, { fundAnnualReturnPct: number; byHorizon: Record<HorizonKey, ScenarioHorizonResult> }>;
}

export interface PredictionAvailable {
  available: true;
  testPortfolioId: string;
  name: string;
  niftyScenarios: {
    lookbackYears: number;
    sampleCount: number;
    annualizedReturnPct: Record<ScenarioKey, number>;
  };
  totalInvested: number;
  holdings: HoldingProjection[];
  portfolio: Record<ScenarioKey, { byHorizon: Record<HorizonKey, ScenarioHorizonResult> }>;
}

export interface PredictionUnavailable {
  available: false;
  reason: string;
}

export type Prediction = PredictionAvailable | PredictionUnavailable;
