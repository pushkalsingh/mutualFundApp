import { Component, Input, OnChanges, SimpleChanges, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FundService } from '../../core/services/fund.service';
import { SipSimulation } from '../../core/models/sip-simulation.model';

function defaultStartDate(): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 5);
  return d.toISOString().slice(0, 10);
}

// Shown only for a single selected fund — mirrors the Rolling Returns panel
// (per PRD Module A's "SIP & XIRR Simulator"). Self-contained: owns its own
// form state and re-runs the simulation on demand rather than reacting to
// every keystroke, since each run is a real NAV-history query.
@Component({
  selector: 'app-sip-simulator-panel',
  standalone: true,
  imports: [DecimalPipe, FormsModule],
  templateUrl: './sip-simulator-panel.component.html',
  styleUrl: './sip-simulator-panel.component.scss',
})
export class SipSimulatorPanelComponent implements OnChanges {
  private readonly fundService = inject(FundService);

  @Input({ required: true }) schemeCode!: number;

  amount = 5000;
  startDate = defaultStartDate();
  dayOfMonth = 1;

  loading = signal(false);
  result = signal<SipSimulation | null>(null);

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['schemeCode']) {
      this.result.set(null);
      this.simulate();
    }
  }

  simulate(): void {
    if (!(this.amount > 0)) return;
    this.loading.set(true);
    this.fundService.getSipSimulation(this.schemeCode, { amount: this.amount, startDate: this.startDate, dayOfMonth: this.dayOfMonth }).subscribe({
      next: (r) => {
        this.result.set(r);
        this.loading.set(false);
      },
      error: () => {
        this.result.set(null);
        this.loading.set(false);
      },
    });
  }
}
