import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE } from '../constants/api';
import { IngestionMeta } from '../models/meta.model';

@Injectable({ providedIn: 'root' })
export class MetaService {
  private readonly http = inject(HttpClient);

  getIngestionMeta(): Observable<IngestionMeta> {
    return this.http.get<IngestionMeta>(`${API_BASE}/meta`);
  }

  triggerRefresh(): Observable<{ status: string }> {
    return this.http.post<{ status: string }>(`${API_BASE}/meta/refresh`, {});
  }
}
