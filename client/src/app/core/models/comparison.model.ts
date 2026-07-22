export interface SeriesPoint {
  date: string;
  normalizedValue: number;
}

export interface FundSeriesPoint extends SeriesPoint {
  navValue: number;
}

export interface NiftySeriesPoint extends SeriesPoint {
  closingValue: number;
}

export interface ComparisonResult {
  schemeCode: number;
  schemeName: string;
  amcName: string;
  category: string;
  schemeType?: string;
  planType: string;
  optionType: string;
  period: string;
  fundSeries: FundSeriesPoint[];
  niftySeries: NiftySeriesPoint[];
}
