import { Component, OnInit, inject, signal } from '@angular/core';
import { DecimalPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { WatchlistService } from '../../core/services/watchlist.service';
import { WatchlistEntry } from '../../core/models/watchlist.model';
import { Scheme } from '../../core/models/scheme.model';
import { FundSearchComponent } from '../../shared/components/fund-search.component';
import { SpinnerComponent } from '../../shared/components/spinner.component';
import { TableExportButtonsComponent } from '../../shared/components/table-export-buttons.component';

@Component({
  selector: 'app-watchlist',
  standalone: true,
  imports: [DecimalPipe, DatePipe, RouterLink, FundSearchComponent, SpinnerComponent, TableExportButtonsComponent],
  templateUrl: './watchlist.component.html',
  styleUrl: './watchlist.component.scss',
})
export class WatchlistComponent implements OnInit {
  private readonly watchlistService = inject(WatchlistService);

  entries = signal<WatchlistEntry[]>([]);
  loading = signal(true);
  errorMessage = signal<string | null>(null);
  addError = signal<string | null>(null);
  adding = signal(false);

  ngOnInit(): void {
    this.load();
  }

  onFundSelected(scheme: Scheme): void {
    this.adding.set(true);
    this.addError.set(null);
    this.watchlistService.add(scheme.schemeCode).subscribe({
      next: () => {
        this.adding.set(false);
        this.load();
      },
      error: (err) => {
        this.adding.set(false);
        this.addError.set(err?.error?.error?.message ?? 'Failed to add to watchlist.');
      },
    });
  }

  remove(schemeCode: number): void {
    this.watchlistService.remove(schemeCode).subscribe({
      next: () => this.load(),
      error: () => {},
    });
  }

  private load(): void {
    this.loading.set(true);
    this.errorMessage.set(null);
    this.watchlistService.list().subscribe({
      next: (entries) => {
        this.entries.set(entries);
        this.loading.set(false);
      },
      error: (err) => {
        this.errorMessage.set(err?.error?.error?.message ?? 'Failed to load your watchlist.');
        this.loading.set(false);
      },
    });
  }
}
