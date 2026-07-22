import html2canvas from 'html2canvas';

function triggerDownload(href: string, filename: string): void {
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = filename;
  anchor.click();
}

// Wraps a cell's text for CSV (Excel-compatible): quoted if it contains a
// comma, quote, or newline, with internal quotes doubled.
function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

// Reads whatever's currently rendered in a <table> element — works on any
// table across the app with zero per-component data wiring — and
// downloads it as a CSV, which opens directly in Excel/Google Sheets.
export function downloadTableAsCsv(table: HTMLTableElement, filename: string): void {
  const rows = Array.from(table.rows).map((row) =>
    Array.from(row.cells)
      .map((cell) => csvEscape(cell.innerText.trim().replace(/\s+/g, ' ')))
      .join(','),
  );
  // Leading UTF-8 BOM so Excel renders ₹/— correctly instead of mojibake.
  const csv = '﻿' + rows.join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  triggerDownload(url, filename);
  URL.revokeObjectURL(url);
}

// Renders any DOM element (typically a table or a card wrapping one) to a
// JPEG snapshot via html2canvas — a genuine screenshot of what's on
// screen, colors/borders/fonts included, not a re-drawn approximation.
export async function downloadElementAsJpg(element: HTMLElement, filename: string): Promise<void> {
  const canvas = await html2canvas(element, { backgroundColor: '#ffffff', scale: 2 });
  const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
  triggerDownload(dataUrl, filename);
}
