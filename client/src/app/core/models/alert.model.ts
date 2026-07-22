export type AlertMetric = 'returnPct' | 'currentNav';
export type AlertCondition = 'above' | 'below';

export interface AlertThreshold {
  _id: string;
  schemeCode: number;
  schemeName: string;
  metric: AlertMetric;
  period?: string;
  condition: AlertCondition;
  thresholdValue: number;
  active: boolean;
  lastTriggeredAt: string | null;
  createdAt: string;
}

export interface AddAlertRequest {
  schemeCode: number;
  metric: AlertMetric;
  period?: string;
  condition: AlertCondition;
  thresholdValue: number;
}
