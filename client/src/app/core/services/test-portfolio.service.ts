import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE } from '../constants/api';
import { Prediction, TestPortfolio, TestPortfolioHolding } from '../models/test-portfolio.model';

export interface SaveTestPortfolioRequest {
  name: string;
  holdings: TestPortfolioHolding[];
}

@Injectable({ providedIn: 'root' })
export class TestPortfolioService {
  private readonly http = inject(HttpClient);

  list(): Observable<TestPortfolio[]> {
    return this.http.get<TestPortfolio[]>(`${API_BASE}/test-portfolios`);
  }

  get(id: string): Observable<TestPortfolio> {
    return this.http.get<TestPortfolio>(`${API_BASE}/test-portfolios/${id}`);
  }

  create(request: SaveTestPortfolioRequest): Observable<TestPortfolio> {
    return this.http.post<TestPortfolio>(`${API_BASE}/test-portfolios`, request);
  }

  update(id: string, request: SaveTestPortfolioRequest): Observable<TestPortfolio> {
    return this.http.put<TestPortfolio>(`${API_BASE}/test-portfolios/${id}`, request);
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${API_BASE}/test-portfolios/${id}`);
  }

  predict(id: string): Observable<Prediction> {
    return this.http.post<Prediction>(`${API_BASE}/test-portfolios/${id}/predict`, {});
  }
}
