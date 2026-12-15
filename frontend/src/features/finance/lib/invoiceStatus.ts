import { Invoice } from '@/shared/types/index';
import { today } from '@/shared/lib/dates';

export const invStatus = (i: Invoice) => {
  const paid = i.payments.reduce((s, p) => s + p.amount, 0);
  if (paid >= i.amount) return 'Paid';
  if (i.dueDate && i.dueDate < today()) return 'Overdue';
  return paid > 0 ? 'Partial' : 'Unpaid';
};
