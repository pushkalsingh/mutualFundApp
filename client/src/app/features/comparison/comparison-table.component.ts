import { Component, Input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FundStats } from '../../core/models/stats.model';
import { TableExportButtonsComponent } from '../../shared/components/table-export-buttons.component';

export interface FundComparisonRow {
  schemeCode: number;
  schemeName: string;
  color: string;
  stats: FundStats | null;
}

@Component({
  selector: 'app-comparison-table',
  standalone: true,
  imports: [DecimalPipe, TableExportButtonsComponent],
  templateUrl: './comparison-table.component.html',
  styleUrl: './comparison-table.component.scss',
})
export class ComparisonTableComponent {
  @Input({ required: true }) rows: FundComparisonRow[] = [];
  @Input() niftyReturnPct: number | null = null;
  @Input() periodLabel = '6M';

  isAvailable(stats: FundStats | null): stats is Extract<FundStats, { available: true }> {
    return !!stats && stats.available;
  }
}
