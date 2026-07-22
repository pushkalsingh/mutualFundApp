import { Component, Input, OnChanges, SimpleChanges, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FundService } from '../../core/services/fund.service';
import { Allocation } from '../../core/models/allocation.model';
import { SpinnerComponent } from '../../shared/components/spinner.component';
import { TableExportButtonsComponent } from '../../shared/components/table-export-buttons.component';

// Module C's "Sector Allocation & Concentration" + "Market Cap
// Classification" — shown for a single selected fund.
@Component({
  selector: 'app-allocation-breakdown',
  standalone: true,
  imports: [DecimalPipe, SpinnerComponent, TableExportButtonsComponent],
  templateUrl: './allocation-breakdown.component.html',
  styleUrl: './allocation-breakdown.component.scss',
})
export class AllocationBreakdownComponent implements OnChanges {
  private readonly fundService = inject(FundService);

  @Input({ required: true }) schemeCode!: number;

  loading = signal(false);
  data = signal<Allocation | null>(null);

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['schemeCode']) {
      this.fetch();
    }
  }

  barWidth(pct: number, max: number): string {
    return `${max > 0 ? (pct / max) * 100 : 0}%`;
  }

  maxPct(entries: { pct: number }[]): number {
    return entries.reduce((max, e) => Math.max(max, e.pct), 0);
  }

  private fetch(): void {
    this.loading.set(true);
    this.fundService.getAllocation(this.schemeCode).subscribe({
      next: (result) => {
        this.data.set(result);
        this.loading.set(false);
      },
      error: () => {
        this.data.set(null);
        this.loading.set(false);
      },
    });
  }
}
