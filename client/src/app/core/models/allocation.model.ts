export interface SectorAllocationEntry {
  sector: string;
  pct: number;
}

export interface CapAllocationEntry {
  cap: string;
  pct: number;
}

export interface BenchmarkComparisonEntry {
  bucket: string;
  fundPct: number;
  niftyPct: number;
  overweightPct: number;
}

export interface AllocationAvailable {
  available: true;
  schemeCode: number;
  schemeName: string;
  portfolioDate: string;
  sectorAllocation: SectorAllocationEntry[];
  top5ConcentrationPct: number;
  capAllocation: CapAllocationEntry[];
  benchmarkComparison: BenchmarkComparisonEntry[];
}

export interface AllocationUnavailable {
  available: false;
  schemeCode: number;
  schemeName: string;
}

export type Allocation = AllocationAvailable | AllocationUnavailable;
