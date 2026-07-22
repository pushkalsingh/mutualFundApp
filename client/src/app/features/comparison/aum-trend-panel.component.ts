import { Component, Input, OnChanges, SimpleChanges, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { BaseChartDirective } from 'ng2-charts';
import { ChartConfiguration, ChartData } from 'chart.js';
import { FundService } from '../../core/services/fund.service';
import { AumTrend } from '../../core/models/aum-trend.model';
import { SpinnerComponent } from '../../shared/components/spinner.component';

// Module D's "AUM Trend Analysis". There's no free historical AUM feed —
// AMFI/AAUM data is only ever a snapshot — so this reads back a real time
// series that ingestion/ingestAum.js on the server started accumulating
// one data point per day. It'll be thin at first and get more useful the
// longer the app keeps running its daily refresh.
@Component({
  selector: 'app-aum-trend-panel',
  standalone: true,
  imports: [DecimalPipe, BaseChartDirective, SpinnerComponent],
  templateUrl: './aum-trend-panel.component.html',
  styleUrl: './aum-trend-panel.component.scss',
})
export class AumTrendPanelComponent implements OnChanges {
  private readonly fundService = inject(FundService);

  @Input({ required: true }) schemeCode!: number;

  loading = signal(false);
  data = signal<AumTrend | null>(null);

  chartData: ChartData<'line'> = { labels: [], datasets: [] };
  chartOptions: ChartConfiguration<'line'>['options'] = {};

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['schemeCode']) {
      this.fetch();
    }
  }

  private fetch(): void {
    this.loading.set(true);
    this.fundService.getAumTrend(this.schemeCode).subscribe({
      next: (result) => {
        this.data.set(result);
        this.loading.set(false);
        if (result.available && result.points.length >= 2) this.buildChart(result);
      },
      error: () => {
        this.data.set(null);
        this.loading.set(false);
      },
    });
  }

  private buildChart(result: Extract<AumTrend, { available: true }>): void {
    this.chartData = {
      labels: result.points.map((p) => p.date.slice(0, 10)),
      datasets: [
        {
          label: 'AUM (₹ Cr)',
          data: result.points.map((p) => p.aumCr),
          borderColor: '#2f54c5',
          backgroundColor: 'rgba(47,84,197,0.12)',
          fill: true,
          pointRadius: 2,
          tension: 0.2,
        },
      ],
    };
    this.chartOptions = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { y: { title: { display: true, text: '₹ Cr' } } },
    };
  }
}
