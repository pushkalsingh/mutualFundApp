export interface SipSimulationAvailable {
  available: true;
  schemeCode: number;
  schemeName: string;
  sipAmount: number;
  dayOfMonth: number;
  installmentCount: number;
  totalInvested: number;
  currentValue: number;
  absoluteGainPct: number;
  xirrPct: number | null;
  firstInstallmentDate: string;
  lastInstallmentDate: string;
  asOfDate: string;
}

export interface SipSimulationUnavailable {
  available: false;
  reason: string;
  schemeCode: number;
  schemeName: string;
}

export type SipSimulation = SipSimulationAvailable | SipSimulationUnavailable;
