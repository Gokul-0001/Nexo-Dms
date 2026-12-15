import type { ReactElement } from 'react';
import type { PlanTemplate } from '@/features/marketing/types';
import type { StageKey } from '@/features/marketing/types';

export type ServiceKey = 'marketing';

export type PageKey =
  | 'dashboard'
  | 'clients'
  | 'plans'
  | 'calendar'
  | 'content'
  | 'ads'
  | 'tasks'
  | 'members'
  | 'roles'
  | 'billing'
  | 'expenses'
  | 'reports'
  | 'activity'
  | 'settings';

export interface Perm {
  view: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
}

export type Permissions = Record<PageKey, Perm>;

/**
 * Access level. admin: everything. lead (Team Lead / Manager): runs all client work and approves,
 * no settings/roles/price changes. team: sees and works only on content they are part of.
 */
export type RoleLevel = 'admin' | 'lead' | 'team';

export interface Role {
  id: string;
  name: string;
  system?: boolean;
  level: RoleLevel;
  permissions: Permissions;
}

export interface Member {
  id: string;
  name: string;
  email: string;
  phone: string;
  roleId: string;
  active: boolean;
  worksOn: StageKey[]; // which stages this person can be assigned to
  unavailable: string[]; // manual unavailable dates (YYYY-MM-DD)
}

/** One Active/Inactive change on a client, kept so we know when and why a client was switched. */
export interface StatusChange {
  active: boolean;
  /** Date and time of the change, local YYYY-MM-DDTHH:mm. */
  at: string;
  reason: string;
  /** Member id of whoever made the change, or 'system' for automatic changes. */
  by: string;
}

export interface Client {
  id: string;
  /** Human-friendly client ID shown in tables, e.g. CL-0001. The backend should generate this. */
  code: string;
  businessName: string;
  /** Short code shown on calendar chips, e.g. BLOOM. Unique per client. */
  shortCode: string;
  /** The client's own name (the person we deal with). */
  contactName: string;
  phone: string;
  email: string;
  /** Someone on the client's side who manages this work (optional). */
  teamContactName: string;
  teamContactPhone: string;
  /** Manual Active/Inactive switch. Turns on automatically when a plan is created. */
  active: boolean;
  /** Newest first. */
  statusHistory?: StatusChange[];
  address: string;
  gst: string;
  notes: string;
  /** Content pillars for this client's calendar (dropdown when adding content). */
  pillars?: string[];
  /** Master Google Drive folder for this client's footage. */
  driveLink?: string;
  services: ServiceKey[];
  createdAt: string;
}

export interface Payment {
  id: string;
  date: string;
  amount: number;
  method: string;
  note: string;
}

export interface Invoice {
  id: string;
  number: string;
  clientId: string;
  planId?: string;
  amount: number;
  issueDate: string;
  dueDate: string;
  payments: Payment[];
  note: string;
}

export interface Expense {
  id: string;
  date: string;
  category: string;
  description: string;
  amount: number;
  clientId?: string;
  planId?: string;
}

export interface ActivityEntry {
  id: string;
  at: string;
  userId: string;
  action: string;
  entity: string;
  entityId?: string;
  detail: string;
}

export interface Settings {
  companyName: string;
  email: string;
  phone: string;
  address: string;
  templates: PlanTemplate[];
}

// ---- app shell ----
export interface AppRoute {
  path: string;
  page: PageKey;
  element: ReactElement;
}
export interface NavItem {
  to: string;
  label: string;
  icon: string;
  page: PageKey;
}
export interface ServiceNav {
  key: string;
  label: string;
  icon: string;
  items: NavItem[];
}
