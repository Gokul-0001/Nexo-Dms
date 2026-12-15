import type { Client } from '@/shared/types';

/** Active/Inactive is a manual switch on the client. Creating a marketing plan switches it on automatically. */
export const clientActive = (c: Client) => c.active;
