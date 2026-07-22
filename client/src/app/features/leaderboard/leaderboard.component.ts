import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DatePipe, DecimalPipe } from '@angular/common';
import { LeaderboardService } from '../../core/services/leaderboard.service';
import { LeaderboardKind, LeaderboardResult } from '../../core/models/leaderboard.model';
import { CATEGORIES } from '../../core/constants/categories';
import { PERIODS, DEFAULT_PERIOD } from '../../core/constants/periods';
import { LeaderboardTableComponent } from './leaderboard-table.component';
import { AffiliateCtaComponent } from '../../shared/components/affiliate-cta.component';
import { SpinnerComponent } from '../../shared/components/spinner.component';

const TABS: { kind: LeaderboardKind; label: string }[] = [
  { kind: 'corrected', label: 'Top 10 Corrected' },
  { kind: 'risen', label: 'Top 10 Risen' },
  { kind: 'following-market', label: 'Top 10 Following Market' },
];

@Component({
  selector: 'app-leaderboard',
  standalone: true,
  imports: [FormsModule, RouterLink, DatePipe, DecimalPipe, LeaderboardTableComponent, AffiliateCtaComponent, SpinnerComponent],
  templateUrl: './leaderboard.component.html',
  styleUrl: './leaderboard.component.scss',
})
export class LeaderboardComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly leaderboardService = inject(LeaderboardService);

  readonly tabs = TABS;
  readonly categories = CATEGORIES;
  readonly periods = PERIODS;

  activeKind = signal<LeaderboardKind>('corrected');
  category = signal<string>('');
  period = signal<string>(DEFAULT_PERIOD);
  minAum: number | null = null;
  result = signal<LeaderboardResult | null>(null);
  loading = signal(false);

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const tab = (params.get('tab') as LeaderboardKind) ?? 'corrected';
      this.activeKind.set(tab);
      this.load();
    });
  }

  selectTab(kind: LeaderboardKind): void {
    this.router.navigate(['/leaderboard', kind]);
  }

  onCategoryChange(value: string): void {
    this.category.set(value);
    this.load();
  }

  onPeriodChange(value: string): void {
    this.period.set(value);
    this.load();
  }

  onMinAumChange(): void {
    this.load();
  }

  private load(): void {
    this.loading.set(true);
    this.leaderboardService
      .getLeaderboard(this.activeKind(), this.period(), {
        category: this.category() || undefined,
        minAumCr: this.minAum ?? undefined,
      })
      .subscribe({
        next: (result) => {
          this.result.set(result);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
  }
}
