import { Component, OnInit, ViewChild, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ComparisonResult } from '../../core/models/comparison.model';
import { FundStats } from '../../core/models/stats.model';
import { FundHoldings } from '../../core/models/holdings.model';
import { Scheme } from '../../core/models/scheme.model';
import { FundService } from '../../core/services/fund.service';
import { BenchmarkService } from '../../core/services/benchmark.service';
import { FundSearchComponent } from '../../shared/components/fund-search.component';
import { ComparisonChartComponent, ChartViewMode, ChartFundSeries } from './comparison-chart.component';
import { ComparisonTableComponent, FundComparisonRow } from './comparison-table.component';
import { RiskMetricsTableComponent, RiskMetricsRow } from './risk-metrics-table.component';
import { RollingReturnsPanelComponent } from './rolling-returns-panel.component';
import { SipSimulatorPanelComponent } from './sip-simulator-panel.component';
import { OverlapMatrixComponent } from './overlap-matrix.component';
import { AllocationBreakdownComponent } from './allocation-breakdown.component';
import { AumTrendPanelComponent } from './aum-trend-panel.component';
import { HoldingsTableComponent } from './holdings-table.component';
import { AffiliateCtaComponent } from '../../shared/components/affiliate-cta.component';
import { SpinnerComponent } from '../../shared/components/spinner.component';
import { downloadComparisonCsv, CsvFundSeries } from '../../shared/utils/csv-export.util';
import { downloadChartAsPng } from '../../shared/utils/chart-export.util';
import { colorForIndex } from '../../shared/utils/chart-palette.util';
import { PERIODS, DEFAULT_PERIOD } from '../../core/constants/periods';

const MAX_FUNDS = 10;

interface FundEntry {
  schemeCode: number;
  schemeName: string;
  color: string;
  comparison: ComparisonResult | null;
  stats: FundStats | null;
  error: string | null;
}

@Component({
  selector: 'app-comparison',
  standalone: true,
  imports: [
    FundSearchComponent,
    ComparisonChartComponent,
    ComparisonTableComponent,
    RiskMetricsTableComponent,
    RollingReturnsPanelComponent,
    SipSimulatorPanelComponent,
    OverlapMatrixComponent,
    AllocationBreakdownComponent,
    AumTrendPanelComponent,
    HoldingsTableComponent,
    AffiliateCtaComponent,
    SpinnerComponent,
  ],
  templateUrl: './comparison.component.html',
  styleUrl: './comparison.component.scss',
})
export class ComparisonComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly fundService = inject(FundService);
  private readonly benchmarkService = inject(BenchmarkService);

  @ViewChild(ComparisonChartComponent) private readonly chartComponent?: ComparisonChartComponent;

  readonly maxFunds = MAX_FUNDS;
  readonly periods = PERIODS;

  entries = signal<FundEntry[]>([]);
  period = signal<string>(DEFAULT_PERIOD);
  niftyReturnPct = signal<number | null>(null);
  singleFundHoldings = signal<FundHoldings | null>(null);
  viewMode = signal<ChartViewMode>('absolute');

  ngOnInit(): void {
    const paramCode = this.route.snapshot.paramMap.get('schemeCode');
    const queryCodes = this.route.snapshot.queryParamMap.get('codes');
    const queryPeriod = this.route.snapshot.queryParamMap.get('period');
    if (queryPeriod && this.periods.some((p) => p.key === queryPeriod)) {
      this.period.set(queryPeriod);
    }

    const codes = new Set<number>();
    if (paramCode) codes.add(Number(paramCode));
    if (queryCodes) {
      queryCodes
        .split(',')
        .map(Number)
        .filter((n) => Number.isFinite(n) && n > 0)
        .forEach((n) => codes.add(n));
    }
    [...codes].slice(0, MAX_FUNDS).forEach((code) => this.addEntryByCode(code));
  }

  get atMax(): boolean {
    return this.entries().length >= MAX_FUNDS;
  }

  get chartFunds(): ChartFundSeries[] {
    return this.entries()
      .filter((e): e is FundEntry & { comparison: ComparisonResult } => e.comparison !== null)
      .map((e) => ({ schemeCode: e.schemeCode, schemeName: e.schemeName, color: e.color, fundSeries: e.comparison.fundSeries }));
  }

  get niftySeries() {
    const withData = this.entries().find((e) => e.comparison !== null);
    return withData?.comparison?.niftySeries ?? [];
  }

  get tableRows(): FundComparisonRow[] {
    return this.entries().map((e) => ({ schemeCode: e.schemeCode, schemeName: e.schemeName, color: e.color, stats: e.stats }));
  }

  get hasAnyData(): boolean {
    return this.entries().some((e) => e.comparison !== null);
  }

  get schemeCodes(): number[] {
    return this.entries().map((e) => e.schemeCode);
  }

  get periodLabel(): string {
    return this.periods.find((p) => p.key === this.period())?.label ?? '6M';
  }

  onFundSelected(scheme: Scheme): void {
    if (this.atMax || this.entries().some((e) => e.schemeCode === scheme.schemeCode)) return;
    this.addEntryByCode(scheme.schemeCode, scheme.schemeName);
  }

  removeFund(schemeCode: number): void {
    this.entries.update((list) => list.filter((e) => e.schemeCode !== schemeCode));
    this.syncUrl();
    this.refreshSingleHoldings();
    if (this.entries().length === 0) {
      this.niftyReturnPct.set(null);
    }
  }

  onPeriodChange(periodKey: string): void {
    this.period.set(periodKey);
    this.niftyReturnPct.set(null);
    this.syncUrl();
    // Re-fetch comparison + stats for every currently selected fund at the new period.
    this.entries().forEach((e) => this.fetchFundData(e.schemeCode));
  }

  setViewMode(mode: ChartViewMode): void {
    this.viewMode.set(mode);
  }

  exportCsv(): void {
    const withData = this.entries().filter((e): e is FundEntry & { comparison: ComparisonResult } => e.comparison !== null);
    if (withData.length === 0) return;
    const funds: CsvFundSeries[] = withData.map((e) => ({ schemeName: e.schemeName, fundSeries: e.comparison.fundSeries }));
    downloadComparisonCsv(funds, this.niftySeries, 'fund-comparison.csv');
  }

  exportPng(): void {
    const chart = this.chartComponent?.getChartInstance();
    if (!chart) return;
    downloadChartAsPng(chart, 'fund-comparison.png');
  }

  private addEntryByCode(schemeCode: number, schemeNameHint?: string): void {
    const color = colorForIndex(this.entries().length);
    const entry: FundEntry = {
      schemeCode,
      schemeName: schemeNameHint ?? `Scheme #${schemeCode}`,
      color,
      comparison: null,
      stats: null,
      error: null,
    };
    this.entries.update((list) => [...list, entry]);
    this.syncUrl();
    this.refreshSingleHoldings();
    this.fetchFundData(schemeCode);
  }

  private fetchFundData(schemeCode: number): void {
    const period = this.period();
    this.fundService.getComparison(schemeCode, period).subscribe({
      next: (result) => {
        this.updateEntry(schemeCode, (e) => ({ ...e, comparison: result, schemeName: result.schemeName, error: null }));
        if (this.niftyReturnPct() == null) {
          this.benchmarkService.getNifty50(period).subscribe((n) => this.niftyReturnPct.set(n.returnPct));
        }
      },
      error: (err) => {
        this.updateEntry(schemeCode, (e) => ({
          ...e,
          error: err?.error?.error?.message ?? `Failed to load data for scheme ${schemeCode}.`,
        }));
      },
    });
    this.fundService.getStats(schemeCode, period).subscribe({
      next: (stats) => this.updateEntry(schemeCode, (e) => ({ ...e, stats })),
      error: () => {},
    });
  }

  private updateEntry(schemeCode: number, updater: (e: FundEntry) => FundEntry): void {
    this.entries.update((list) => list.map((e) => (e.schemeCode === schemeCode ? updater(e) : e)));
  }

  private refreshSingleHoldings(): void {
    const list = this.entries();
    if (list.length !== 1) {
      this.singleFundHoldings.set(null);
      return;
    }
    const soleCode = list[0].schemeCode;
    this.fundService.getHoldings(soleCode).subscribe({
      next: (h) => {
        // Guard against a race: only apply if this fund is still the sole
        // selection when the response arrives (the user may have added or
        // removed funds while this request was in flight).
        const current = this.entries();
        if (current.length === 1 && current[0].schemeCode === soleCode) {
          this.singleFundHoldings.set(h);
        }
      },
      error: () => this.singleFundHoldings.set(null),
    });
  }

  private syncUrl(): void {
    const codes = this.entries().map((e) => e.schemeCode);
    const queryParams: Record<string, string> = {};
    if (codes.length) queryParams['codes'] = codes.join(',');
    if (this.period() !== DEFAULT_PERIOD) queryParams['period'] = this.period();
    this.router.navigate([], { relativeTo: this.route, queryParams, replaceUrl: true });
  }
}
