export interface BrokerOption {
  key: string;
  name: string;
  url: string;
  ctaLabel: string;
}

export interface PartnerConfig {
  enabled: boolean;
  disclosure: string;
  brokers: BrokerOption[];
}
