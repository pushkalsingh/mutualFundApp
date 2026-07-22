import { Component, Input, OnChanges, SimpleChanges, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FundService } from '../../core/services/fund.service';
import { OverlapMatrix } from '../../core/models/overlap.model';
import { SpinnerComponent } from '../../shared/components/spinner.component';
import { TableExportButtonsComponent } from '../../shared/components/table-export-buttons.component';

// Module C's "Portfolio Overlap Matrix" — shown once 2+ funds are selected
// on the Comparison page (a matrix needs at least a 2x2 to say anything).
@Component({
  selector: 'app-overlap-matrix',
  standalone: true,
  imports: [DecimalPipe, SpinnerComponent, TableExportButtonsComponent],
  templateUrl: './overlap-matrix.component.html',
  styleUrl: './overlap-matrix.component.scss',
})
export class OverlapMatrixComponent implements OnChanges {
  private readonly fundService = inject(FundService);

  @Input({ required: true }) schemeCodes: number[] = [];

  loading = signal(false);
  data = signal<OverlapMatrix | null>(null);

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['schemeCodes'] && this.schemeCodes.length >= 2) {
      this.fetch();
    }
  }

  cellClass(value: number | null, isDiagonal: boolean): string {
    if (isDiagonal || value == null) return '';
    if (value >= 50) return 'overlap-high';
    if (value >= 25) return 'overlap-medium';
    return 'overlap-low';
  }

  private fetch(): void {
    this.loading.set(true);
    this.fundService.getOverlap(this.schemeCodes).subscribe({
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
