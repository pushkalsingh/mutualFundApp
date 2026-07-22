import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { PartnerService } from '../../core/services/partner.service';
import { PartnerConfig } from '../../core/models/partner.model';

// Renders nothing until at least one broker's PARTNER_URL_<KEY> is
// configured server-side (server/.env, see config/brokers.js +
// partnerService.js). Always pairs the CTA with a visible "Sponsored"
// disclosure, not just fine print, per standard affiliate-disclosure
// practice (ASCI guidelines in India).
@Component({
  selector: 'app-affiliate-cta',
  standalone: true,
  templateUrl: './affiliate-cta.component.html',
  styleUrl: './affiliate-cta.component.scss',
})
export class AffiliateCtaComponent implements OnInit {
  private readonly partnerService = inject(PartnerService);

  // Short variant: compact inline banner (leaderboard/sector pages).
  // Default: fuller card (dashboard/comparison pages).
  @Input() variant: 'card' | 'compact' = 'card';

  partner = signal<PartnerConfig | null>(null);

  ngOnInit(): void {
    this.partnerService.getConfig().subscribe({
      next: (config) => this.partner.set(config),
      error: () => this.partner.set(null),
    });
  }
}
