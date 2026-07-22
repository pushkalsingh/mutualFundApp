// Distinct categorical colors for up to 10 funds on the same chart/table.
// Nifty 50 always renders separately in grey (see comparison-chart.component).
export const FUND_COLOR_PALETTE: readonly string[] = [
  '#1a56db',
  '#e11d48',
  '#059669',
  '#d97706',
  '#7c3aed',
  '#0891b2',
  '#db2777',
  '#65a30d',
  '#ea580c',
  '#4338ca',
];

export function colorForIndex(index: number): string {
  return FUND_COLOR_PALETTE[index % FUND_COLOR_PALETTE.length];
}
