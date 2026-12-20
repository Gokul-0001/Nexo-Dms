import { Invoice } from '@/shared/types/index';
import { today } from '@/shared/lib/dates';

/** Total received on an invoice. */
export const invPaid = (i: Invoice) => i.payments.reduce((s, p) => s + p.amount, 0);

/** What is still to be paid on an invoice. */
export const invBalance = (i: Invoice) => Math.max(0, i.amount - invPaid(i));

export const invStatus = (i: Invoice) => {
  const paid = invPaid(i);
  if (paid >= i.amount) return 'Paid';
  if (i.dueDate && i.dueDate < today()) return 'Overdue';
  return paid > 0 ? 'Partial' : 'Unpaid';
};
