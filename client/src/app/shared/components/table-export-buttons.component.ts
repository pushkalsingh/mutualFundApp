import { Component, Input } from '@angular/core';
import { downloadTableAsCsv, downloadElementAsJpg } from '../utils/table-export.util';

// Drop-in export toolbar for any table: `[target]` is the DOM element to
// export (pass a template reference variable, e.g. `#exportTarget`, on a
// wrapper div or directly on the <table>). Excel export reads whatever
// text is currently rendered in the table's cells; Image export takes a
// real screenshot of the target element via html2canvas.
@Component({
  selector: 'app-table-export-buttons',
  standalone: true,
  template: `
    <div class="table-export-buttons">
      <button type="button" (click)="exportCsv()" title="Download as CSV (opens in Excel)">⤓ Excel</button>
      <button type="button" (click)="exportJpg()" title="Download as a JPG image">⤓ Image</button>
    </div>
  `,
  styleUrl: './table-export-buttons.component.scss',
})
export class TableExportButtonsComponent {
  @Input({ required: true }) target!: HTMLElement;
  @Input() filenameBase = 'table';

  exportCsv(): void {
    const table = this.target instanceof HTMLTableElement ? this.target : this.target.querySelector('table');
    if (table) downloadTableAsCsv(table as HTMLTableElement, `${this.filenameBase}.csv`);
  }

  exportJpg(): void {
    downloadElementAsJpg(this.target, `${this.filenameBase}.jpg`);
  }
}
