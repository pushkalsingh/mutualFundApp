import { Component, OnInit, inject, signal } from '@angular/core';
import { MetaService } from '../../core/services/meta.service';
import { IngestionMeta } from '../../core/models/meta.model';

@Component({
  selector: 'app-disclaimer-banner',
  standalone: true,
  templateUrl: './disclaimer-banner.component.html',
  styleUrl: './disclaimer-banner.component.scss',
})
export class DisclaimerBannerComponent implements OnInit {
  private readonly metaService = inject(MetaService);

  meta = signal<IngestionMeta | null>(null);

  ngOnInit(): void {
    this.metaService.getIngestionMeta().subscribe({
      next: (meta) => this.meta.set(meta),
      error: () => this.meta.set(null),
    });
  }
}
