import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE } from '../constants/api';
import { LeaderboardKind, LeaderboardResult } from '../models/leaderboard.model';

export interface LeaderboardQueryOptions {
  category?: string;
  minAumCr?: number;
}

@Injectable({ providedIn: 'root' })
export class LeaderboardService {
  private readonly http = inject(HttpClient);

  getLeaderboard(kind: LeaderboardKind, period = '6m', options: LeaderboardQueryOptions = {}): Observable<LeaderboardResult> {
    const params: Record<string, string> = { period };
    if (options.category) params['category'] = options.category;
    if (options.minAumCr != null) params['minAum'] = String(options.minAumCr);
    return this.http.get<LeaderboardResult>(`${API_BASE}/leaderboard/${kind}`, { params });
  }
}
