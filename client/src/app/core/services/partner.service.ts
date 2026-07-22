import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, shareReplay } from 'rxjs';
import { API_BASE } from '../constants/api';
import { PartnerConfig } from '../models/partner.model';

@Injectable({ providedIn: 'root' })
export class PartnerService {
  private readonly http = inject(HttpClient);

  // Static app-wide config (not per-user) — fetch once, share the result
  // with every component that asks instead of re-requesting per page.
  private readonly config$: Observable<PartnerConfig> = this.http
    .get<PartnerConfig>(`${API_BASE}/partner`)
    .pipe(shareReplay(1));

  getConfig(): Observable<PartnerConfig> {
    return this.config$;
  }
}
