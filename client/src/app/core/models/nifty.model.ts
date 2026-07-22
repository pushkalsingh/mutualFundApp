export interface NiftySummary {
  period: string;
  asOf: string;
  returnPct: number;
  series: { date: string; closingValue: number }[];
}
