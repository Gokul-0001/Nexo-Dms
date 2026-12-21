import type { EarningKind, PayType, PayRate } from './types';

export const PAY_TYPE_LABEL: Record<PayType, string> = {
  'per-work': 'Per work',
  monthly: 'Monthly salary',
  both: 'Salary + per work',
  none: 'Not on payroll',
};

export const EARNING_LABEL: Record<EarningKind, string> = {
  work: 'Work',
  salary: 'Salary',
  allowance: 'Allowance',
  bonus: 'Bonus',
  deduction: 'Deduction',
};

/** Colour of each line type in the ledger. */
export const LINE_TONE: Record<EarningKind | 'payment' | 'advance', string> = {
  work: 'bg-primary/12 text-primary',
  salary: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300',
  allowance: 'bg-teal-500/15 text-teal-600 dark:text-teal-300',
  bonus: 'bg-violet-500/15 text-violet-600 dark:text-violet-300',
  deduction: 'bg-danger/12 text-danger',
  payment: 'bg-success/15 text-success',
  advance: 'bg-warning/15 text-warning',
};

export const UNIT_LABEL: Record<PayRate['unit'], string> = {
  video: 'per video',
  shoot: 'per shoot',
  project: 'per project',
  design: 'per design',
  task: 'per task',
};

export const PAY_METHODS = ['UPI', 'Bank transfer', 'Cash', 'Cheque'];

/** "₹250" or "₹1,000–₹4,500". */
export const rateText = (r: Pick<PayRate, 'min' | 'max'>) =>
  r.min === r.max ? `₹${r.min.toLocaleString('en-IN')}` : `₹${r.min.toLocaleString('en-IN')}–₹${r.max.toLocaleString('en-IN')}`;
