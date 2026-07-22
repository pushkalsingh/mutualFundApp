function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export interface CsvFundSeries {
  schemeName: string;
  fundSeries: { date: string; navValue: number; normalizedValue: number }[];
}

// Builds one CSV with a Date column, Nifty 50 columns, and a pair of NAV/
// Normalized columns per fund — aligned by date (a fund missing a
// particular trading day just leaves those cells blank) so 1-10 funds
// export into a single comparable sheet.
export function downloadComparisonCsv(
  funds: CsvFundSeries[],
  niftySeries: { date: string; closingValue: number; normalizedValue: number }[],
  filename = 'comparison.csv',
): void {
  const dateKey = (d: string) => d.slice(0, 10);
  const fundLookups = funds.map((f) => new Map(f.fundSeries.map((p) => [dateKey(p.date), p])));

  const rows = niftySeries.map((niftyPoint, i) => {
    const date = dateKey(niftyPoint.date);
    const cells = [date, niftyPoint.closingValue, niftyPoint.normalizedValue.toFixed(2)];
    fundLookups.forEach((lookup) => {
      const point = lookup.get(date);
      cells.push(point?.navValue ?? '', point?.normalizedValue?.toFixed(2) ?? '');
    });
    return cells.join(',');
  });

  const fundHeaders = funds.flatMap((f) => [`${f.schemeName} NAV`, `${f.schemeName} Normalized`]);
  const header = ['Date', 'Nifty 50 Close', 'Nifty 50 Normalized', ...fundHeaders].join(',');
  const csv = [header, ...rows].join('\n');
  triggerDownload(new Blob([csv], { type: 'text/csv' }), filename);
}
