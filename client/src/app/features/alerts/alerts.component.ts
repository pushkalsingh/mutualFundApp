import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { AlertService } from '../../core/services/alert.service';
import { AlertThreshold, AlertCondition, AlertMetric } from '../../core/models/alert.model';
import { Scheme } from '../../core/models/scheme.model';
import { FundSearchComponent } from '../../shared/components/fund-search.component';
import { SpinnerComponent } from '../../shared/components/spinner.component';
import { TableExportButtonsComponent } from '../../shared/components/table-export-buttons.component';

@Component({
  selector: 'app-alerts',
  standalone: true,
  imports: [FormsModule, DatePipe, FundSearchComponent, SpinnerComponent, TableExportButtonsComponent],
  templateUrl: './alerts.component.html',
  styleUrl: './alerts.component.scss',
})
export class AlertsComponent implements OnInit {
  private readonly alertService = inject(AlertService);

  alerts = signal<AlertThreshold[]>([]);
  loading = signal(true);
  errorMessage = signal<string | null>(null);
  addError = signal<string | null>(null);
  adding = signal(false);

  selectedScheme = signal<Scheme | null>(null);
  metric: AlertMetric = 'returnPct';
  period = '6M';
  condition: AlertCondition = 'below';
  thresholdValue: number | null = null;

  ngOnInit(): void {
    this.load();
  }

  onFundSelected(scheme: Scheme): void {
    this.selectedScheme.set(scheme);
  }

  clearSelectedFund(): void {
    this.selectedScheme.set(null);
  }

  submitAdd(): void {
    const scheme = this.selectedScheme();
    if (!scheme || this.thresholdValue == null) return;

    this.adding.set(true);
    this.addError.set(null);
    this.alertService
      .add({
        schemeCode: scheme.schemeCode,
        metric: this.metric,
        period: this.metric === 'returnPct' ? this.period : undefined,
        condition: this.condition,
        thresholdValue: this.thresholdValue,
      })
      .subscribe({
        next: () => {
          this.adding.set(false);
          this.selectedScheme.set(null);
          this.thresholdValue = null;
          this.load();
        },
        error: (err) => {
          this.adding.set(false);
          this.addError.set(err?.error?.error?.message ?? 'Failed to create alert.');
        },
      });
  }

  remove(alertId: string): void {
    this.alertService.remove(alertId).subscribe({
      next: () => this.load(),
      error: () => {},
    });
  }

  private load(): void {
    this.loading.set(true);
    this.alertService.list().subscribe({
      next: (alerts) => {
        this.alerts.set(alerts);
        this.loading.set(false);
      },
      error: (err) => {
        this.errorMessage.set(err?.error?.error?.message ?? 'Failed to load your alerts.');
        this.loading.set(false);
      },
    });
  }
}
