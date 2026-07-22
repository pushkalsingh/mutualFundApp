import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE } from '../constants/api';
import { Scheme } from '../models/scheme.model';
import { ComparisonResult } from '../models/comparison.model';
import { FundStats } from '../models/stats.model';
import { FundHoldings } from '../models/holdings.model';
import { RollingReturns } from '../models/rolling-returns.model';
import { SipSimulation } from '../models/sip-simulation.model';
import { OverlapMatrix } from '../models/overlap.model';
import { Allocation } from '../models/allocation.model';
import { AumTrend } from '../models/aum-trend.model';

@Injectable({ providedIn: 'root' })
export class FundService {
  private readonly http = inject(HttpClient);

  search(query: string): Observable<Scheme[]> {
    return this.http.get<Scheme[]>(`${API_BASE}/funds/search`, { params: { q: query } });
  }

  getComparison(schemeCode: number, period = '6m'): Observable<ComparisonResult> {
    return this.http.get<ComparisonResult>(`${API_BASE}/funds/${schemeCode}/comparison`, { params: { period } });
  }

  getStats(schemeCode: number, period = '6m'): Observable<FundStats> {
    return this.http.get<FundStats>(`${API_BASE}/funds/${schemeCode}/stats`, { params: { period } });
  }

  getHoldings(schemeCode: number): Observable<FundHoldings> {
    return this.http.get<FundHoldings>(`${API_BASE}/funds/${schemeCode}/holdings`);
  }

  getRollingReturns(schemeCode: number, window = '3y'): Observable<RollingReturns> {
    return this.http.get<RollingReturns>(`${API_BASE}/funds/${schemeCode}/rolling-returns`, { params: { window } });
  }

  getSipSimulation(
    schemeCode: number,
    params: { amount: number; startDate: string; dayOfMonth?: number },
  ): Observable<SipSimulation> {
    const query: Record<string, string> = { amount: String(params.amount), startDate: params.startDate };
    if (params.dayOfMonth != null) query['dayOfMonth'] = String(params.dayOfMonth);
    return this.http.get<SipSimulation>(`${API_BASE}/funds/${schemeCode}/sip-simulator`, { params: query });
  }

  getOverlap(schemeCodes: number[]): Observable<OverlapMatrix> {
    return this.http.get<OverlapMatrix>(`${API_BASE}/funds/overlap`, { params: { codes: schemeCodes.join(',') } });
  }

  getAllocation(schemeCode: number): Observable<Allocation> {
    return this.http.get<Allocation>(`${API_BASE}/funds/${schemeCode}/allocation`);
  }

  getAumTrend(schemeCode: number): Observable<AumTrend> {
    return this.http.get<AumTrend>(`${API_BASE}/funds/${schemeCode}/aum-trend`);
  }
}
