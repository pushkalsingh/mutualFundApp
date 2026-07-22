import { Component, Input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FundStats } from '../../core/models/stats.model';
import { TableExportButtonsComponent } from '../../shared/components/table-export-buttons.component';

export interface RiskMetricsRow {
  schemeCode: number;
  schemeName: string;
  color: string;
  stats: FundStats | null;
}

@Component({
  selector: 'app-risk-metrics-table',
  standalone: true,
  imports: [DecimalPipe, TableExportButtonsComponent],
  templateUrl: './risk-metrics-table.component.html',
  styleUrl: './risk-metrics-table.component.scss',
})
export class RiskMetricsTableComponent {
  @Input({ required: true }) rows: RiskMetricsRow[] = [];
  @Input() periodLabel = '6M';

  isAvailable(stats: FundStats | null): stats is Extract<FundStats, { available: true }> {
    return !!stats && stats.available;
  }
}
