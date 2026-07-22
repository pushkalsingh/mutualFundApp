import { Routes } from '@angular/router';
import { authGuard } from './shared/guards/auth.guard';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
  },
  { path: 'leaderboard', redirectTo: 'leaderboard/corrected', pathMatch: 'full' },
  {
    path: 'leaderboard/:tab',
    loadComponent: () => import('./features/leaderboard/leaderboard.component').then((m) => m.LeaderboardComponent),
  },
  {
    path: 'sector',
    loadComponent: () => import('./features/sector/sector.component').then((m) => m.SectorComponent),
  },
  {
    path: 'compare',
    loadComponent: () => import('./features/comparison/comparison.component').then((m) => m.ComparisonComponent),
  },
  {
    path: 'compare/:schemeCode',
    loadComponent: () => import('./features/comparison/comparison.component').then((m) => m.ComparisonComponent),
  },
  {
    path: 'calculators',
    loadComponent: () => import('./features/calculators/calculators.component').then((m) => m.CalculatorsComponent),
  },
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'register',
    loadComponent: () => import('./features/auth/register.component').then((m) => m.RegisterComponent),
  },
  {
    path: 'forgot-password',
    loadComponent: () => import('./features/auth/forgot-password.component').then((m) => m.ForgotPasswordComponent),
  },
  {
    path: 'reset-password',
    loadComponent: () => import('./features/auth/reset-password.component').then((m) => m.ResetPasswordComponent),
  },
  {
    path: 'verify-email',
    loadComponent: () => import('./features/auth/verify-email.component').then((m) => m.VerifyEmailComponent),
  },
  {
    path: 'portfolio',
    canActivate: [authGuard],
    loadComponent: () => import('./features/portfolio/portfolio.component').then((m) => m.PortfolioComponent),
  },
  {
    path: 'watchlist',
    canActivate: [authGuard],
    loadComponent: () => import('./features/watchlist/watchlist.component').then((m) => m.WatchlistComponent),
  },
  {
    path: 'alerts',
    canActivate: [authGuard],
    loadComponent: () => import('./features/alerts/alerts.component').then((m) => m.AlertsComponent),
  },
  {
    path: 'test-portfolio',
    canActivate: [authGuard],
    loadComponent: () => import('./features/test-portfolio/test-portfolio.component').then((m) => m.TestPortfolioComponent),
  },
  { path: '**', redirectTo: '' },
];
