import { Component, Input } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FundHoldings, CapCategory } from '../../core/models/holdings.model';
import { TableExportButtonsComponent } from '../../shared/components/table-export-buttons.component';

@Component({
  selector: 'app-holdings-table',
  standalone: true,
  imports: [DatePipe, DecimalPipe, TableExportButtonsComponent],
  templateUrl: './holdings-table.component.html',
  styleUrl: './holdings-table.component.scss',
})
export class HoldingsTableComponent {
  @Input({ required: true }) holdings!: FundHoldings;

  capCssClass(category: CapCategory | undefined): string {
    return (category ?? 'Unknown').toLowerCase().replace(/\s+/g, '-');
  }
}
