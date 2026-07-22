import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE } from '../constants/api';
import { AddAlertRequest, AlertThreshold } from '../models/alert.model';

@Injectable({ providedIn: 'root' })
export class AlertService {
  private readonly http = inject(HttpClient);

  list(): Observable<AlertThreshold[]> {
    return this.http.get<AlertThreshold[]>(`${API_BASE}/alerts`);
  }

  add(request: AddAlertRequest): Observable<AlertThreshold> {
    return this.http.post<AlertThreshold>(`${API_BASE}/alerts`, request);
  }

  remove(alertId: string): Observable<void> {
    return this.http.delete<void>(`${API_BASE}/alerts/${alertId}`);
  }
}
