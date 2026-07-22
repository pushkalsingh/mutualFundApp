import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE } from '../constants/api';
import { NiftySummary } from '../models/nifty.model';

@Injectable({ providedIn: 'root' })
export class BenchmarkService {
  private readonly http = inject(HttpClient);

  getNifty50(period = '6m'): Observable<NiftySummary> {
    return this.http.get<NiftySummary>(`${API_BASE}/benchmark/nifty50`, { params: { period } });
  }
}
