import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import { API_BASE } from '../constants/api';
import { User } from '../models/user.model';

interface AuthResponse {
  user: User;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);

  private readonly currentUserSignal = signal<User | null>(null);
  // Tracks whether the initial /auth/me check (session restore on page
  // load) has completed, so guards/UI can wait for it instead of racing
  // ahead and treating "not checked yet" as "logged out".
  private readonly sessionCheckedSignal = signal(false);

  readonly currentUser = this.currentUserSignal.asReadonly();
  readonly sessionChecked = this.sessionCheckedSignal.asReadonly();
  readonly isAuthenticated = computed(() => this.currentUserSignal() !== null);

  checkSession(): Observable<User | null> {
    return this.http.get<{ user: User | null }>(`${API_BASE}/auth/me`).pipe(
      map((res) => res.user),
      tap({
        next: (user) => {
          this.currentUserSignal.set(user);
          this.sessionCheckedSignal.set(true);
        },
        error: () => {
          this.currentUserSignal.set(null);
          this.sessionCheckedSignal.set(true);
        },
      }),
    );
  }

  register(email: string, password: string): Observable<User> {
    return this.http
      .post<AuthResponse>(`${API_BASE}/auth/register`, { email, password })
      .pipe(
        map((res) => res.user),
        tap((user) => this.currentUserSignal.set(user)),
      );
  }

  login(email: string, password: string): Observable<User> {
    return this.http
      .post<AuthResponse>(`${API_BASE}/auth/login`, { email, password })
      .pipe(
        map((res) => res.user),
        tap((user) => this.currentUserSignal.set(user)),
      );
  }

  logout(): Observable<void> {
    return this.http
      .post<{ status: string }>(`${API_BASE}/auth/logout`, {})
      .pipe(
        map(() => undefined),
        tap(() => this.currentUserSignal.set(null)),
      );
  }

  getGoogleClientId(): Observable<{ clientId: string | null }> {
    return this.http.get<{ clientId: string | null }>(`${API_BASE}/auth/google-client-id`);
  }

  loginWithGoogle(idToken: string): Observable<User> {
    return this.http
      .post<AuthResponse>(`${API_BASE}/auth/google`, { idToken })
      .pipe(
        map((res) => res.user),
        tap((user) => this.currentUserSignal.set(user)),
      );
  }

  resendVerification(): Observable<{ alreadyVerified: boolean }> {
    return this.http.post<{ alreadyVerified: boolean }>(`${API_BASE}/auth/resend-verification`, {});
  }

  verifyEmail(token: string): Observable<User> {
    return this.http
      .post<AuthResponse>(`${API_BASE}/auth/verify-email`, { token })
      .pipe(
        map((res) => res.user),
        tap((user) => this.currentUserSignal.set(user)),
      );
  }

  forgotPassword(email: string): Observable<{ status: string }> {
    return this.http.post<{ status: string }>(`${API_BASE}/auth/forgot-password`, { email });
  }

  resetPassword(token: string, newPassword: string): Observable<User> {
    return this.http
      .post<AuthResponse>(`${API_BASE}/auth/reset-password`, { token, newPassword })
      .pipe(
        map((res) => res.user),
        tap((user) => this.currentUserSignal.set(user)),
      );
  }
}
