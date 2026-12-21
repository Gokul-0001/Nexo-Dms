import type { Earning, PayrollData, Payout } from '../types';

export const sum = (xs: { amount: number }[]) => xs.reduce((s, x) => s + x.amount, 0);

/** Earned, paid and the balance for one person. Positive balance = we owe them; negative = advance still to recover. */
export function personTotals(d: PayrollData, memberId: string, month?: string) {
  const inMonth = <T extends { date: string }>(x: T) => !month || x.date.startsWith(month);
  const earn = d.earnings.filter((e) => e.memberId === memberId);
  const paid = d.payouts.filter((p) => p.memberId === memberId);
  return {
    earned: sum(earn.filter(inMonth)),
    paid: sum(paid.filter(inMonth)),
    advances: sum(paid.filter((p) => p.kind === 'advance' && inMonth(p))),
    work: earn.filter((e) => e.kind === 'work' && inMonth(e)).length,
    /** All time, never per month: what is still owed right now. */
    balance: sum(earn) - sum(paid),
    lastPaid: paid
      .map((p) => p.date)
      .sort()
      .at(-1),
  };
}

/** Ledger line: an earning (+) or a payment / advance (−). */
export type LedgerLine = {
  id: string;
  date: string;
  memberId: string;
  type: Earning['kind'] | Payout['kind'];
  amount: number;
  e?: Earning;
  p?: Payout;
};

export const ledgerOf = (d: PayrollData): LedgerLine[] =>
  [
    ...d.earnings.map((e) => ({ id: e.id, date: e.date, memberId: e.memberId, type: e.kind, amount: e.amount, e })),
    ...d.payouts.map((p) => ({ id: p.id, date: p.date, memberId: p.memberId, type: p.kind, amount: -p.amount, p })),
  ].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
