import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE } from '../constants/api';
import {
  AddHoldingRequest,
  AddSipRequest,
  PortfolioResult,
  PortfolioXirr,
  PortfolioHistory,
  PortfolioAllocation,
} from '../models/portfolio.model';

@Injectable({ providedIn: 'root' })
export class PortfolioService {
  private readonly http = inject(HttpClient);

  list(): Observable<PortfolioResult> {
    return this.http.get<PortfolioResult>(`${API_BASE}/portfolio`);
  }

  add(request: AddHoldingRequest): Observable<{ holding: unknown; note: string | null }> {
    return this.http.post<{ holding: unknown; note: string | null }>(`${API_BASE}/portfolio`, request);
  }

  addSip(request: AddSipRequest): Observable<{ installmentCount: number; note: string | null }> {
    return this.http.post<{ installmentCount: number; note: string | null }>(`${API_BASE}/portfolio/sip`, request);
  }

  remove(holdingId: string): Observable<void> {
    return this.http.delete<void>(`${API_BASE}/portfolio/${holdingId}`);
  }

  getXirr(): Observable<PortfolioXirr> {
    return this.http.get<PortfolioXirr>(`${API_BASE}/portfolio/xirr`);
  }

  getHistory(): Observable<PortfolioHistory> {
    return this.http.get<PortfolioHistory>(`${API_BASE}/portfolio/history`);
  }

  getAllocation(): Observable<PortfolioAllocation> {
    return this.http.get<PortfolioAllocation>(`${API_BASE}/portfolio/allocation`);
  }
}
