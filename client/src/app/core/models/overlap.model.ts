export interface OverlapFund {
  schemeCode: number;
  schemeName: string;
  available: boolean;
}

export interface OverlapMatrix {
  funds: OverlapFund[];
  matrix: (number | null)[][];
  commonHoldings: string[];
}
