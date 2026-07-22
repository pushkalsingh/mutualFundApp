import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe, DecimalPipe } from '@angular/common';
import { TestPortfolioService } from '../../core/services/test-portfolio.service';
import { TestPortfolio, TestPortfolioHolding, Prediction, ScenarioKey, HorizonKey } from '../../core/models/test-portfolio.model';
import { Scheme } from '../../core/models/scheme.model';
import { FundSearchComponent } from '../../shared/components/fund-search.component';
import { SpinnerComponent } from '../../shared/components/spinner.component';
import { TableExportButtonsComponent } from '../../shared/components/table-export-buttons.component';

const DEFAULT_AMOUNT = 10000;

@Component({
  selector: 'app-test-portfolio',
  standalone: true,
  imports: [FormsModule, DatePipe, DecimalPipe, FundSearchComponent, SpinnerComponent, TableExportButtonsComponent],
  templateUrl: './test-portfolio.component.html',
  styleUrl: './test-portfolio.component.scss',
})
export class TestPortfolioComponent implements OnInit {
  private readonly service = inject(TestPortfolioService);

  readonly scenarioKeys: ScenarioKey[] = ['rise', 'flat', 'correction'];
  readonly horizonKeys: HorizonKey[] = ['6m', '1y', '3y'];
  readonly scenarioLabels: Record<ScenarioKey, string> = { rise: 'Rise', flat: 'Flat', correction: 'Correction' };
  readonly horizonLabels: Record<HorizonKey, string> = { '6m': '6 Months', '1y': '1 Year', '3y': '3 Years' };

  portfolios = signal<TestPortfolio[]>([]);
  loading = signal(true);
  errorMessage = signal<string | null>(null);

  editingId = signal<string | null>(null); // null = not editing, 'new' = creating
  formName = '';
  formHoldings = signal<TestPortfolioHolding[]>([]);
  saving = signal(false);
  saveError = signal<string | null>(null);

  activePredictionId = signal<string | null>(null);
  prediction = signal<Prediction | null>(null);
  predicting = signal(false);

  ngOnInit(): void {
    this.load();
  }

  startCreate(): void {
    this.editingId.set('new');
    this.formName = '';
    this.formHoldings.set([]);
    this.saveError.set(null);
  }

  startEdit(portfolio: TestPortfolio): void {
    this.editingId.set(portfolio._id);
    this.formName = portfolio.name;
    this.formHoldings.set(portfolio.holdings.map((h) => ({ ...h })));
    this.saveError.set(null);
  }

  cancelEdit(): void {
    this.editingId.set(null);
  }

  onFundSelected(scheme: Scheme): void {
    if (this.formHoldings().some((h) => h.schemeCode === scheme.schemeCode)) return;
    this.formHoldings.update((list) => [...list, { schemeCode: scheme.schemeCode, schemeName: scheme.schemeName, amount: DEFAULT_AMOUNT }]);
  }

  removeFormHolding(schemeCode: number): void {
    this.formHoldings.update((list) => list.filter((h) => h.schemeCode !== schemeCode));
  }

  saveForm(): void {
    const name = this.formName.trim();
    const holdings = this.formHoldings();
    if (!name || holdings.length === 0) return;

    this.saving.set(true);
    this.saveError.set(null);
    const request = { name, holdings };
    const id = this.editingId();
    const save$ = id && id !== 'new' ? this.service.update(id, request) : this.service.create(request);

    save$.subscribe({
      next: () => {
        this.saving.set(false);
        if (id && this.activePredictionId() === id) {
          // Holdings just changed — the shown prediction is now stale.
          this.activePredictionId.set(null);
          this.prediction.set(null);
        }
        this.editingId.set(null);
        this.load();
      },
      error: (err) => {
        this.saving.set(false);
        this.saveError.set(err?.error?.error?.message ?? 'Failed to save test portfolio.');
      },
    });
  }

  deletePortfolio(id: string): void {
    this.service.remove(id).subscribe({
      next: () => {
        if (this.activePredictionId() === id) {
          this.activePredictionId.set(null);
          this.prediction.set(null);
        }
        this.load();
      },
      error: () => {},
    });
  }

  runPredict(id: string): void {
    this.activePredictionId.set(id);
    this.predicting.set(true);
    this.prediction.set(null);
    this.service.predict(id).subscribe({
      next: (result) => {
        this.predicting.set(false);
        this.prediction.set(result);
      },
      error: () => {
        this.predicting.set(false);
      },
    });
  }

  totalAmount(holdings: TestPortfolioHolding[]): number {
    return holdings.reduce((sum, h) => sum + h.amount, 0);
  }

  private load(): void {
    this.loading.set(true);
    this.errorMessage.set(null);
    this.service.list().subscribe({
      next: (portfolios) => {
        this.portfolios.set(portfolios);
        this.loading.set(false);
      },
      error: (err) => {
        this.errorMessage.set(err?.error?.error?.message ?? 'Failed to load your test portfolios.');
        this.loading.set(false);
      },
    });
  }
}
