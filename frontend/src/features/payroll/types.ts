import type { StageKey } from '@/features/marketing/types';

// Payroll: what each person earns (per work or monthly) and what we have paid them.

/** How a person is paid. Both = a monthly salary plus per-work pay. */
export type PayType = 'per-work' | 'monthly' | 'both' | 'none';

/** One line of the rate card, e.g. "Video editing · Basic ₹250 per video" or "Video shoot ₹1,000–₹4,500 per shoot". */
export interface PayRate {
  id: string;
  /** Group on the rate card, e.g. "Video editing & services". */
  group: string;
  name: string;
  /** Fixed rate: min = max. A range lets the amount be chosen per job. */
  min: number;
  max: number;
  unit: 'video' | 'shoot' | 'project' | 'design' | 'task';
  /** Finished content stages this rate pays for, used to suggest pay for finished work. */
  stages?: StageKey[];
}

export interface PayProfile {
  memberId: string;
  type: PayType;
  /** Monthly salary in ₹ (monthly / both). */
  salary: number;
  /** Rate card lines this person is paid by. */
  rateIds: string[];
  note?: string;
}

export type EarningKind = 'work' | 'salary' | 'allowance' | 'bonus' | 'deduction';

/** Money a person has earned (or a deduction). Linked to a client / plan / content when it is project work. */
export interface Earning {
  id: string;
  memberId: string;
  kind: EarningKind;
  /** YYYY-MM-DD the work was done (salary: first of the month). */
  date: string;
  /** What it is, e.g. "Video editing · Basic" or "Travel allowance". */
  label: string;
  rateId?: string;
  qty: number;
  /** Per unit (work) or the amount itself. */
  rate: number;
  /** qty × rate; negative for a deduction. */
  amount: number;
  clientId?: string;
  planId?: string;
  contentId?: string;
  stageKey?: StageKey;
  note?: string;
  createdBy: string;
  createdAt: string;
}

/** Money we paid. An advance is paid before the work is done; it is taken out of later pay automatically. */
export interface Payout {
  id: string;
  memberId: string;
  kind: 'payment' | 'advance';
  date: string;
  amount: number;
  method: string;
  reference: string;
  note?: string;
  createdBy: string;
  createdAt: string;
}

export interface PayrollData {
  rates: PayRate[];
  profiles: PayProfile[];
  earnings: Earning[];
  payouts: Payout[];
}
