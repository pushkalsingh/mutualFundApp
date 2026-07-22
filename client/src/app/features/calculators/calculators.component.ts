import { Component } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TableExportButtonsComponent } from '../../shared/components/table-export-buttons.component';

type GrowthInvestmentType = 'lumpsum' | 'monthly' | 'annual';

interface GrowthOutcome {
  futureValue: number;
  gainLoss: number;
  gainLossPct: number;
}

interface GrowthRow {
  years: number;
  totalInvested: number;
  rise: GrowthOutcome;
  average: GrowthOutcome;
  correction: GrowthOutcome;
}

// PRD Module D ("Operational & Manager Insights"): Direct-vs-Regular TER
// impact and Portfolio Turnover Ratio have no free/structured per-fund data
// source (they live in per-AMC factsheet PDFs, not mfapi.in/AMFI feeds).
// Rather than fabricate fund-specific numbers, both tools here are
// explicit "plug in your own assumptions" calculators — illustrative math,
// clearly labeled, not tied to any specific real fund.
@Component({
  selector: 'app-calculators',
  standalone: true,
  imports: [DecimalPipe, FormsModule, TableExportButtonsComponent],
  templateUrl: './calculators.component.html',
  styleUrl: './calculators.component.scss',
})
export class CalculatorsComponent {
  // TER impact calculator inputs
  investmentAmount = 1000000;
  years = 15;
  expectedGrossReturnPct = 12;
  directTerPct = 0.6;
  regularTerPct = 1.8;

  get directFutureValue(): number {
    return this.futureValue(this.expectedGrossReturnPct - this.directTerPct);
  }

  get regularFutureValue(): number {
    return this.futureValue(this.expectedGrossReturnPct - this.regularTerPct);
  }

  get wealthErosion(): number {
    return this.directFutureValue - this.regularFutureValue;
  }

  get wealthErosionPct(): number {
    return this.regularFutureValue > 0 ? (this.wealthErosion / this.regularFutureValue) * 100 : 0;
  }

  get directReturnPct(): number {
    return this.investmentAmount > 0 ? ((this.directFutureValue - this.investmentAmount) / this.investmentAmount) * 100 : 0;
  }

  get regularReturnPct(): number {
    return this.investmentAmount > 0 ? ((this.regularFutureValue - this.investmentAmount) / this.investmentAmount) * 100 : 0;
  }

  private futureValue(netAnnualReturnPct: number): number {
    return this.investmentAmount * (1 + netAnnualReturnPct / 100) ** this.years;
  }

  // Turnover ratio impact calculator inputs
  turnoverRatioPct = 50;
  roundTripCostPct = 0.3;

  get avgHoldingPeriodYears(): number | null {
    return this.turnoverRatioPct > 0 ? 100 / this.turnoverRatioPct : null;
  }

  get annualCostDragPct(): number {
    return (this.turnoverRatioPct / 100) * this.roundTripCostPct;
  }

  // Total annual cost = this plan's TER (from the calculator above) plus the
  // turnover-driven transaction cost drag, which applies on top of TER
  // regardless of plan.
  get directTotalAnnualCostPct(): number {
    return this.directTerPct + this.annualCostDragPct;
  }

  get regularTotalAnnualCostPct(): number {
    return this.regularTerPct + this.annualCostDragPct;
  }

  // Investment growth projection calculator inputs
  private readonly defaultGrowthHorizons: number[] = [5, 7, 10, 15, 20];

  growthInvestmentType: GrowthInvestmentType = 'monthly';
  growthAmount = 5000;
  growthRiseReturnPct = 15;
  growthAverageReturnPct = 12;
  growthCorrectionReturnPct = 5;
  growthCustomYears: number | null = null;

  setGrowthInvestmentType(type: GrowthInvestmentType): void {
    this.growthInvestmentType = type;
  }

  get growthHorizons(): number[] {
    if (this.growthCustomYears == null || this.growthCustomYears <= 0 || this.defaultGrowthHorizons.includes(this.growthCustomYears)) {
      return this.defaultGrowthHorizons;
    }
    return [...this.defaultGrowthHorizons, this.growthCustomYears].sort((a, b) => a - b);
  }

  get growthRows(): GrowthRow[] {
    return this.growthHorizons.map((years) => {
      const totalInvested = this.growthTotalInvested(years);
      return {
        years,
        totalInvested,
        rise: this.growthOutcome(years, this.growthRiseReturnPct, totalInvested),
        average: this.growthOutcome(years, this.growthAverageReturnPct, totalInvested),
        correction: this.growthOutcome(years, this.growthCorrectionReturnPct, totalInvested),
      };
    });
  }

  private growthTotalInvested(years: number): number {
    if (this.growthInvestmentType === 'lumpsum') return this.growthAmount;
    if (this.growthInvestmentType === 'monthly') return this.growthAmount * years * 12;
    return this.growthAmount * years;
  }

  private growthOutcome(years: number, annualReturnPct: number, totalInvested: number): GrowthOutcome {
    const futureValue = this.growthFutureValue(years, annualReturnPct);
    const gainLoss = futureValue - totalInvested;
    const gainLossPct = totalInvested > 0 ? (gainLoss / totalInvested) * 100 : 0;
    return { futureValue, gainLoss, gainLossPct };
  }

  // SIP contributions are modeled at the start of each period (annuity due),
  // matching how Indian SIPs are typically illustrated.
  private growthFutureValue(years: number, annualReturnPct: number): number {
    const r = annualReturnPct / 100;
    if (this.growthInvestmentType === 'lumpsum') {
      return this.growthAmount * (1 + r) ** years;
    }
    if (this.growthInvestmentType === 'monthly') {
      const rm = r / 12;
      const n = years * 12;
      return rm === 0 ? this.growthAmount * n : this.growthAmount * (((1 + rm) ** n - 1) / rm) * (1 + rm);
    }
    return r === 0 ? this.growthAmount * years : this.growthAmount * (((1 + r) ** years - 1) / r) * (1 + r);
  }
}
