import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe, DecimalPipe } from '@angular/common';
import { LeaderboardService } from '../../core/services/leaderboard.service';
import { LeaderboardResult, LeaderboardKind } from '../../core/models/leaderboard.model';
import { CATEGORIES } from '../../core/constants/categories';
import { PERIODS, DEFAULT_PERIOD } from '../../core/constants/periods';
import { LeaderboardTableComponent } from '../leaderboard/leaderboard-table.component';
import { AffiliateCtaComponent } from '../../shared/components/affiliate-cta.component';
import { SpinnerComponent } from '../../shared/components/spinner.component';

// Sector-first view: pick one category, then switch between its three
// leaderboards (Corrected / Risen / Following Market) via tabs — mirrors
// the main Leaderboard page's one-table-at-a-time pattern, with category
// as the primary filter instead of a secondary one. All three are fetched
// together up front so switching tabs is instant (no reload/flicker).
// Reuses the same /api/leaderboard/:kind?category= endpoints and
// LeaderboardTableComponent — no backend changes needed.
@Component({
  selector: 'app-sector',
  standalone: true,
  imports: [FormsModule, DatePipe, DecimalPipe, LeaderboardTableComponent, AffiliateCtaComponent, SpinnerComponent],
  templateUrl: './sector.component.html',
  styleUrl: './sector.component.scss',
})
export class SectorComponent {
  private readonly leaderboardService = inject(LeaderboardService);

  readonly categories = CATEGORIES;
  readonly periods = PERIODS;

  selectedCategory = signal<string>('');
  period = signal<string>(DEFAULT_PERIOD);
  minAum: number | null = null;
  loading = signal(false);
  corrected = signal<LeaderboardResult | null>(null);
  risen = signal<LeaderboardResult | null>(null);
  followingMarket = signal<LeaderboardResult | null>(null);
  activeTab = signal<LeaderboardKind>('corrected');

  readonly tabs: { kind: LeaderboardKind; label: string }[] = [
    { kind: 'corrected', label: 'Top 10 Corrected' },
    { kind: 'risen', label: 'Top 10 Risen' },
    { kind: 'following-market', label: 'Top 10 Following Market' },
  ];

  setActiveTab(kind: LeaderboardKind): void {
    this.activeTab.set(kind);
  }

  onCategoryChange(category: string): void {
    this.selectedCategory.set(category);
    this.load();
  }

  onPeriodChange(period: string): void {
    this.period.set(period);
    this.load();
  }

  onMinAumChange(): void {
    this.load();
  }

  private load(): void {
    const category = this.selectedCategory();
    if (!category) {
      this.corrected.set(null);
      this.risen.set(null);
      this.followingMarket.set(null);
      return;
    }

    const options = { category, minAumCr: this.minAum ?? undefined };
    this.loading.set(true);
    let remaining = 3;
    const onOneDone = () => {
      remaining -= 1;
      if (remaining === 0) this.loading.set(false);
    };

    this.leaderboardService.getLeaderboard('corrected', this.period(), options).subscribe((r) => {
      this.corrected.set(r);
      onOneDone();
    });
    this.leaderboardService.getLeaderboard('risen', this.period(), options).subscribe((r) => {
      this.risen.set(r);
      onOneDone();
    });
    this.leaderboardService.getLeaderboard('following-market', this.period(), options).subscribe((r) => {
      this.followingMarket.set(r);
      onOneDone();
    });
  }
}
