import { Component, OnInit, ViewChild, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe, DecimalPipe } from '@angular/common';
import { BaseChartDirective } from 'ng2-charts';
import { ChartConfiguration, ChartData } from 'chart.js';
import { PortfolioService } from '../../core/services/portfolio.service';
import { PortfolioResult, PortfolioXirr, PortfolioHistory, PortfolioAllocation } from '../../core/models/portfolio.model';
import { Scheme } from '../../core/models/scheme.model';
import { AuthService } from '../../core/services/auth.service';
import { FundSearchComponent } from '../../shared/components/fund-search.component';
import { SpinnerComponent } from '../../shared/components/spinner.component';
import { TableExportButtonsComponent } from '../../shared/components/table-export-buttons.component';

type AddMode = 'lumpsum' | 'sip';

// Gain/loss for every holding is computed live on the server from
// whatever the latest nav_history entry currently is (see
// portfolioService.js) — there's no separate portfolio refresh step, so
// simply reloading this page after a data refresh (scheduled, startup
// catch-up, or the header's "Update to Latest Data" button) shows
// up-to-date gains and losses automatically.
@Component({
  selector: 'app-portfolio',
  standalone: true,
  imports: [FormsModule, DatePipe, DecimalPipe, FundSearchComponent, BaseChartDirective, SpinnerComponent, TableExportButtonsComponent],
  templateUrl: './portfolio.component.html',
  styleUrl: './portfolio.component.scss',
})
export class PortfolioComponent implements OnInit {
  private readonly portfolioService = inject(PortfolioService);
  private readonly authService = inject(AuthService);

  readonly userEmail = this.authService.currentUser()?.email ?? '';
  readonly today = new Date().toISOString().slice(0, 10);

  result = signal<PortfolioResult | null>(null);
  loading = signal(true);
  errorMessage = signal<string | null>(null);

  selectedScheme = signal<Scheme | null>(null);
  investedAmount: number | null = null;
  purchaseDate = '';
  adding = signal(false);
  addError = signal<string | null>(null);
  addNote = signal<string | null>(null);

  addMode = signal<AddMode>('lumpsum');
  sipAmount: number | null = null;
  sipStartDate = '';
  sipDayOfMonth = 1;

  xirr = signal<PortfolioXirr | null>(null);
  history = signal<PortfolioHistory | null>(null);
  allocation = signal<PortfolioAllocation | null>(null);

  @ViewChild(BaseChartDirective) private readonly chartDirective?: BaseChartDirective;
  chartData: ChartData<'line'> = { labels: [], datasets: [] };
  chartOptions: ChartConfiguration<'line'>['options'] = {};

  ngOnInit(): void {
    this.reloadAll();
  }

  setAddMode(mode: AddMode): void {
    this.addMode.set(mode);
    this.addError.set(null);
    this.addNote.set(null);
  }

  onFundSelected(scheme: Scheme): void {
    this.selectedScheme.set(scheme);
  }

  clearSelectedFund(): void {
    this.selectedScheme.set(null);
  }

  submitAdd(): void {
    const scheme = this.selectedScheme();
    if (!scheme || !this.investedAmount || !this.purchaseDate) return;

    this.adding.set(true);
    this.addError.set(null);
    this.addNote.set(null);

    this.portfolioService
      .add({ schemeCode: scheme.schemeCode, investedAmount: this.investedAmount, purchaseDate: this.purchaseDate })
      .subscribe({
        next: (res) => {
          this.adding.set(false);
          if (res.note) this.addNote.set(res.note);
          this.selectedScheme.set(null);
          this.investedAmount = null;
          this.purchaseDate = '';
          this.reloadAll();
        },
        error: (err) => {
          this.adding.set(false);
          this.addError.set(err?.error?.error?.message ?? 'Failed to add holding.');
        },
      });
  }

  submitAddSip(): void {
    const scheme = this.selectedScheme();
    if (!scheme || !this.sipAmount || !this.sipStartDate) return;

    this.adding.set(true);
    this.addError.set(null);
    this.addNote.set(null);

    this.portfolioService
      .addSip({
        schemeCode: scheme.schemeCode,
        sipAmount: this.sipAmount,
        startDate: this.sipStartDate,
        dayOfMonth: this.sipDayOfMonth,
      })
      .subscribe({
        next: (res) => {
          this.adding.set(false);
          this.addNote.set(res.note ?? `Added ${res.installmentCount} SIP installments.`);
          this.selectedScheme.set(null);
          this.sipAmount = null;
          this.sipStartDate = '';
          this.reloadAll();
        },
        error: (err) => {
          this.adding.set(false);
          this.addError.set(err?.error?.error?.message ?? 'Failed to add SIP.');
        },
      });
  }

  abs(value: number): number {
    return Math.abs(value);
  }

  removeHolding(holdingId: string): void {
    this.portfolioService.remove(holdingId).subscribe({
      next: () => this.reloadAll(),
      error: () => {},
    });
  }

  private reloadAll(): void {
    this.load();
    this.loadXirr();
    this.loadHistory();
    this.loadAllocation();
  }

  private loadXirr(): void {
    this.portfolioService.getXirr().subscribe({
      next: (result) => this.xirr.set(result),
      error: () => this.xirr.set(null),
    });
  }

  private loadAllocation(): void {
    this.portfolioService.getAllocation().subscribe({
      next: (result) => this.allocation.set(result),
      error: () => this.allocation.set(null),
    });
  }

  private loadHistory(): void {
    this.portfolioService.getHistory().subscribe({
      next: (result) => {
        this.history.set(result);
        if (result.available) this.buildChart(result.points);
      },
      error: () => this.history.set(null),
    });
  }

  maxAllocationPct(entries: { pct: number }[]): number {
    return entries.reduce((max, e) => Math.max(max, e.pct), 0);
  }

  private buildChart(points: { date: string; portfolioValue: number; niftyShadowValue: number }[]): void {
    this.chartData = {
      labels: points.map((p) => p.date.slice(0, 10)),
      datasets: [
        {
          label: 'Your Portfolio',
          data: points.map((p) => p.portfolioValue),
          borderColor: '#2f54c5',
          pointRadius: 0,
          borderWidth: 2,
          tension: 0.15,
        },
        {
          label: 'If invested in Nifty 50 instead',
          data: points.map((p) => p.niftyShadowValue),
          borderColor: '#8892a0',
          pointRadius: 0,
          borderWidth: 2,
          borderDash: [5, 4],
          tension: 0.15,
        },
      ],
    };
    this.chartOptions = {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { position: 'top' },
        tooltip: {
          callbacks: {
            label: (ctx) => `${ctx.dataset.label}: ₹${(ctx.parsed.y as number).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`,
          },
        },
      },
      scales: {
        y: { title: { display: true, text: '₹ Value' } },
      },
    };
  }

  private load(): void {
    this.loading.set(true);
    this.errorMessage.set(null);
    this.portfolioService.list().subscribe({
      next: (result) => {
        this.result.set(result);
        this.loading.set(false);
      },
      error: (err) => {
        this.errorMessage.set(err?.error?.error?.message ?? 'Failed to load your portfolio.');
        this.loading.set(false);
      },
    });
  }
}
