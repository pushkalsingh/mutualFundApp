import { Chart } from 'chart.js';

export function downloadChartAsPng(chart: Chart, filename = 'comparison-chart.png'): void {
  const dataUrl = chart.toBase64Image();
  const anchor = document.createElement('a');
  anchor.href = dataUrl;
  anchor.download = filename;
  anchor.click();
}
