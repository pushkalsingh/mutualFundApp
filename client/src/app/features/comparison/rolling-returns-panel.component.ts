import { Component, Input, OnChanges, SimpleChanges, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { BaseChartDirective } from 'ng2-charts';
import { ChartConfiguration, ChartData } from 'chart.js';
import { FundService } from '../../core/services/fund.service';
import { RollingReturns } from '../../core/models/rolling-returns.model';
import { ROLLING_WINDOWS, DEFAULT_ROLLING_WINDOW } from '../../core/constants/rolling-windows';
import { SpinnerComponent } from '../../shared/components/spinner.component';

// Shown only for a single selected fund (like the holdings table) — a
// return *distribution* across up to 10 overlaid funds would be unreadable,
// and the point of this panel (per PRD Module A) is "how consistent is
// this one fund's return, regardless of when you started investing."
@Component({
  selector: 'app-rolling-returns-panel',
  standalone: true,
  imports: [DecimalPipe, BaseChartDirective, SpinnerComponent],
  templateUrl: './rolling-returns-panel.component.html',
  styleUrl: './rolling-returns-panel.component.scss',
})
export class RollingReturnsPanelComponent implements OnChanges {
  private readonly fundService = inject(FundService);

  @Input({ required: true }) schemeCode!: number;

  readonly windows = ROLLING_WINDOWS;
  window = signal(DEFAULT_ROLLING_WINDOW);
  data = signal<RollingReturns | null>(null);
  loading = signal(false);

  chartData: ChartData<'bar'> = { labels: [], datasets: [] };
  chartOptions: ChartConfiguration<'bar'>['options'] = {};

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['schemeCode']) {
      this.fetch();
    }
  }

  onWindowChange(key: string): void {
    this.window.set(key);
    this.fetch();
  }

  private fetch(): void {
    this.loading.set(true);
    this.fundService.getRollingReturns(this.schemeCode, this.window()).subscribe({
      next: (result) => {
        this.data.set(result);
        this.loading.set(false);
        if (result.available) this.buildChart(result);
      },
      error: () => {
        this.data.set(null);
        this.loading.set(false);
      },
    });
  }

  private buildChart(result: Extract<RollingReturns, { available: true }>): void {
    const labels = result.points.map((p) => p.startDate.slice(0, 10));
    const values = result.points.map((p) => p.returnPct);
    this.chartData = {
      labels,
      datasets: [
        {
          label: `${result.window} Rolling Return (annualized %)`,
          data: values,
          backgroundColor: values.map((v) => (v >= 0 ? 'rgba(26,127,55,0.55)' : 'rgba(192,57,43,0.55)')),
          borderWidth: 0,
        },
      ],
    };
    this.chartOptions = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => `${(ctx.parsed.y as number).toFixed(2)}% annualized`,
          },
        },
      },
      scales: {
        x: { ticks: { maxTicksLimit: 10 } },
        y: { title: { display: true, text: 'Annualized Return (%)' } },
      },
    };
  }
}
