// Single switch point for the data source.
// When the backend is ready: implement `Api` (see contract.ts) and export it here instead of mockApi.
import { mockApi } from './mock/mockApi';
import type { Api } from './contract';

export const api: Api = mockApi;
export type { Api, ContentFilter, NewContent } from './contract';
export { PAGE_KEYS } from './mock/seed';
