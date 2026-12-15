import { describe, expect, it } from 'vitest';
import { invStatus } from './invoiceStatus';
import { addDays, today } from '@/shared/lib/dates';
import type { Invoice } from '@/shared/types';

const inv = (amount: number, paid: number[], dueDate = addDays(today(), 5)) =>
  ({
    id: 'i',
    number: 'INV-1',
    clientId: 'c',
    amount,
    issueDate: today(),
    dueDate,
    note: '',
    payments: paid.map((a, k) => ({ id: 'p' + k, amount: a, date: today(), method: 'UPI' })),
  }) as unknown as Invoice;

describe('invStatus', () => {
  it('Paid when payments cover the amount', () => {
    expect(invStatus(inv(1000, [600, 400]))).toBe('Paid');
  });
  it('Partial when some money is paid and not overdue', () => {
    expect(invStatus(inv(1000, [300]))).toBe('Partial');
  });
  it('Unpaid when nothing is paid and not yet due', () => {
    expect(invStatus(inv(1000, []))).toBe('Unpaid');
  });
  it('Overdue when past the due date and not fully paid', () => {
    expect(invStatus(inv(1000, [300], addDays(today(), -1)))).toBe('Overdue');
  });
});
