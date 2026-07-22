import { Component, OnInit, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DecimalPipe, DatePipe } from '@angular/common';
import { BenchmarkService } from '../../core/services/benchmark.service';
import { NiftySummary } from '../../core/models/nifty.model';
import { Scheme } from '../../core/models/scheme.model';
import { FundSearchComponent } from '../../shared/components/fund-search.component';
import { AffiliateCtaComponent } from '../../shared/components/affiliate-cta.component';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink, DecimalPipe, DatePipe, FundSearchComponent, AffiliateCtaComponent],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit {
  private readonly benchmarkService = inject(BenchmarkService);
  private readonly router = inject(Router);

  nifty = signal<NiftySummary | null>(null);

  ngOnInit(): void {
    this.benchmarkService.getNifty50().subscribe((result) => this.nifty.set(result));
  }

  onFundSelected(scheme: Scheme): void {
    this.router.navigate(['/compare', scheme.schemeCode]);
  }
}
