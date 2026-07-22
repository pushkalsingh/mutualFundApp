import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Subscription, interval } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { MetaService } from '../../core/services/meta.service';
import { IngestionMeta } from '../../core/models/meta.model';

const POLL_INTERVAL_MS = 3000;

// Manual on-demand trigger for the same real-data refresh the server's
// scheduler runs automatically (server/src/jobs/scheduler.js) — lets a
// user pull the latest AMFI/NSE-derived data without touching a terminal.
// Polls /api/meta while a refresh (triggered by this button OR by the
// background scheduler) is in progress, so the "Updating…" state reflects
// reality regardless of what started it.
@Component({
  selector: 'app-data-refresh-control',
  standalone: true,
  imports: [DatePipe],
  templateUrl: './data-refresh-control.component.html',
  styleUrl: './data-refresh-control.component.scss',
})
export class DataRefreshControlComponent implements OnInit, OnDestroy {
  private readonly metaService = inject(MetaService);
  private pollSub?: Subscription;

  meta = signal<IngestionMeta | null>(null);
  triggering = signal(false);
  errorMessage = signal<string | null>(null);

  ngOnInit(): void {
    this.metaService.getIngestionMeta().subscribe((m) => {
      this.meta.set(m);
      if (m.refreshing) this.startPolling();
    });
  }

  ngOnDestroy(): void {
    this.pollSub?.unsubscribe();
  }

  refresh(): void {
    this.triggering.set(true);
    this.errorMessage.set(null);
    this.metaService.triggerRefresh().subscribe({
      next: () => {
        this.triggering.set(false);
        this.startPolling();
      },
      error: (err) => {
        this.triggering.set(false);
        this.errorMessage.set(err?.status === 409 ? 'A refresh is already in progress.' : 'Failed to start refresh.');
      },
    });
  }

  private startPolling(): void {
    this.pollSub?.unsubscribe();
    this.pollSub = interval(POLL_INTERVAL_MS)
      .pipe(switchMap(() => this.metaService.getIngestionMeta()))
      .subscribe((m) => {
        this.meta.set(m);
        if (!m.refreshing) {
          this.pollSub?.unsubscribe();
        }
      });
  }
}
