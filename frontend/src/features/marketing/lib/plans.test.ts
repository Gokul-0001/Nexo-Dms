import { describe, expect, it } from 'vitest';
import { clientMarketingActive, planStatus } from './plans';
import { addDays, today } from '@/shared/lib/dates';
import type { MarketingPlan } from '../types';

const plan = (over: Partial<MarketingPlan>) =>
  ({
    id: 'p1',
    clientId: 'c1',
    type: 'Basic',
    status: 'Active',
    startDate: addDays(today(), -10),
    endDate: addDays(today(), 10),
    ...over,
  }) as MarketingPlan;

describe('planStatus', () => {
  it('an Active plan past its end date becomes Completed', () => {
    expect(planStatus(plan({ endDate: addDays(today(), -1) }))).toBe('Completed');
  });
  it('an Active plan ending today is still Active', () => {
    expect(planStatus(plan({ endDate: today() }))).toBe('Active');
  });
  it('other statuses are kept', () => {
    expect(planStatus(plan({ status: 'Paused' }))).toBe('Paused');
  });
});

describe('clientMarketingActive', () => {
  it('client is Active while they have a running plan', () => {
    expect(clientMarketingActive('c1', [plan({})])).toBe(true);
  });
  it("client is Inactive with only finished, paused or other clients' plans", () => {
    expect(
      clientMarketingActive('c1', [plan({ endDate: addDays(today(), -1) }), plan({ status: 'Paused' }), plan({ clientId: 'c2' })]),
    ).toBe(false);
  });
  it('a new plan makes an Inactive client Active again, old plans stay in history', () => {
    const old = plan({ id: 'old', endDate: addDays(today(), -30) });
    expect(clientMarketingActive('c1', [old])).toBe(false);
    expect(clientMarketingActive('c1', [old, plan({ id: 'new' })])).toBe(true);
  });
});
