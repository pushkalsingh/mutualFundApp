import { Component, Input, OnChanges, ViewChild } from '@angular/core';
import { BaseChartDirective } from 'ng2-charts';
import { ChartConfiguration, ChartData, Chart } from 'chart.js';
import { FundSeriesPoint, NiftySeriesPoint } from '../../core/models/comparison.model';

export type ChartViewMode = 'absolute' | 'percent';

export interface ChartFundSeries {
  schemeCode: number;
  schemeName: string;
  color: string;
  fundSeries: FundSeriesPoint[];
}

// Renders 1-10 fund lines against a shared Nifty 50 line. The shaded
// outperformance/underperformance band (Chart.js scriptable
// segment.backgroundColor, same technique as before) only makes sense for
// exactly one fund vs Nifty — with multiple funds there's no single
// "above/below" story to shade, so it's dropped in favor of plain
// multi-colored lines once more than one fund is selected.
@Component({
  selector: 'app-comparison-chart',
  standalone: true,
  imports: [BaseChartDirective],
  templateUrl: './comparison-chart.component.html',
  styleUrl: './comparison-chart.component.scss',
})
export class ComparisonChartComponent implements OnChanges {
  @Input({ required: true }) funds!: ChartFundSeries[];
  @Input({ required: true }) niftySeries!: NiftySeriesPoint[];
  @Input() viewMode: ChartViewMode = 'absolute';

  @ViewChild(BaseChartDirective) private readonly chartDirective?: BaseChartDirective;

  chartData: ChartData<'line'> = { labels: [], datasets: [] };
  chartOptions: ChartConfiguration<'line'>['options'] = {};

  ngOnChanges(): void {
    if (this.niftySeries?.length && this.funds) {
      this.buildChart();
    }
  }

  getChartInstance(): Chart | undefined {
    return this.chartDirective?.chart;
  }

  private buildChart(): void {
    const offset = this.viewMode === 'percent' ? -100 : 0;
    const yAxisLabel = this.viewMode === 'absolute' ? 'Normalized Value (Base = 100)' : '% Return';
    const suffix = this.viewMode === 'percent' ? '%' : '';

    const labels = this.niftySeries.map((p) => p.date.slice(0, 10));
    const niftyValues = this.niftySeries.map((p) => p.normalizedValue + offset);

    // Align each fund's series onto the Nifty date axis by date-string
    // lookup (rather than assuming identical array lengths/order), so an
    // occasional missing trading day on one fund doesn't misalign the rest.
    const fundLines = this.funds.map((fund) => {
      const byDate = new Map(fund.fundSeries.map((p) => [p.date.slice(0, 10), p.normalizedValue + offset]));
      return { fund, values: labels.map((label) => byDate.get(label) ?? null) };
    });

    const niftyDataset = {
      label: 'Nifty 50',
      data: niftyValues,
      borderColor: '#8892a0',
      pointRadius: 0,
      borderWidth: 2,
      fill: false as const,
      tension: 0.15,
    };

    let datasets: ChartData<'line'>['datasets'];
    if (fundLines.length === 1) {
      const { fund, values } = fundLines[0];
      datasets = [
        niftyDataset,
        {
          label: fund.schemeName,
          data: values,
          borderColor: fund.color,
          pointRadius: 0,
          borderWidth: 2,
          tension: 0.15,
          spanGaps: true,
          fill: { target: 0 },
          segment: {
            backgroundColor: (ctx: { p0DataIndex: number }) => {
              const i = ctx.p0DataIndex;
              const fv = values[i];
              const nv = niftyValues[i];
              if (fv == null || nv == null) return undefined;
              return fv >= nv ? 'rgba(26,127,55,0.18)' : 'rgba(192,57,43,0.18)';
            },
          },
        } as ChartData<'line'>['datasets'][number],
      ];
    } else {
      datasets = [
        niftyDataset,
        ...fundLines.map(({ fund, values }) => ({
          label: fund.schemeName,
          data: values,
          borderColor: fund.color,
          pointRadius: 0,
          borderWidth: 2,
          tension: 0.15,
          spanGaps: true,
          fill: false as const,
        })),
      ];
    }

    this.chartData = { labels, datasets };
    this.chartOptions = {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { position: 'top' },
        tooltip: {
          callbacks: {
            label: (ctx) => `${ctx.dataset.label}: ${(ctx.parsed.y as number).toFixed(2)}${suffix}`,
          },
        },
      },
      scales: {
        y: { title: { display: true, text: yAxisLabel } },
      },
    };
  }
}
