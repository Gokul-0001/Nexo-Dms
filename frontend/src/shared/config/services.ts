import type { ServiceKey } from '@/shared/types';

export interface ServiceInfo {
  key: ServiceKey;
  label: string;
  description: string;
}

/**
 * Every service the agency offers. To add one: add its key to ServiceKey (shared/types),
 * add a row here, then create features/<service>/ (see README).
 */
export const SERVICES: ServiceInfo[] = [
  { key: 'marketing', label: 'Digital Marketing', description: 'Plans, content calendar, Meta Ads & leads' },
];

export const serviceLabel = (k: ServiceKey) => SERVICES.find((s) => s.key === k)?.label ?? k;
