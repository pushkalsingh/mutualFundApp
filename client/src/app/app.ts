import { Component, OnInit, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { DisclaimerBannerComponent } from './shared/components/disclaimer-banner.component';
import { DataRefreshControlComponent } from './shared/components/data-refresh-control.component';
import { EmailVerificationBannerComponent } from './shared/components/email-verification-banner.component';
import { HeaderDropdownComponent, DropdownLink } from './shared/components/header-dropdown.component';
import { AuthService } from './core/services/auth.service';

@Component({
  selector: 'app-root',
  imports: [
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    DisclaimerBannerComponent,
    DataRefreshControlComponent,
    EmailVerificationBannerComponent,
    HeaderDropdownComponent,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App implements OnInit {
  protected readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  // Grouped so the header doesn't grow one link per feature — see
  // HeaderDropdownComponent. Each still routes/behaves exactly as it did
  // as a standalone top-level link.
  readonly analyticsLinks: DropdownLink[] = [
    { path: '/leaderboard/corrected', label: 'Leaderboards' },
    { path: '/sector', label: 'Sectors' },
    { path: '/compare', label: 'Compare' },
    { path: '/calculators', label: 'Calculators' },
  ];

  readonly portfolioLinks: DropdownLink[] = [
    { path: '/portfolio', label: 'Portfolio' },
    { path: '/watchlist', label: 'Watchlist' },
    { path: '/alerts', label: 'Alerts' },
    { path: '/test-portfolio', label: 'Test Portfolio' },
  ];

  ngOnInit(): void {
    this.authService.checkSession().subscribe();
  }

  logout(): void {
    this.authService.logout().subscribe(() => this.router.navigate(['/']));
  }
}
