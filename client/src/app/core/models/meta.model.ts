export interface IngestionMeta {
  source: 'sample' | 'real' | null;
  seededAt: string | null;
  refreshing: boolean;
}
