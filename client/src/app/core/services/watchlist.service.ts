import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE } from '../constants/api';
import { WatchlistEntry } from '../models/watchlist.model';

@Injectable({ providedIn: 'root' })
export class WatchlistService {
  private readonly http = inject(HttpClient);

  list(): Observable<WatchlistEntry[]> {
    return this.http.get<WatchlistEntry[]>(`${API_BASE}/watchlist`);
  }

  add(schemeCode: number): Observable<unknown> {
    return this.http.post(`${API_BASE}/watchlist`, { schemeCode });
  }

  remove(schemeCode: number): Observable<void> {
    return this.http.delete<void>(`${API_BASE}/watchlist/${schemeCode}`);
  }
}
