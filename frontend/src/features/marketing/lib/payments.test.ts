import { describe, expect, it } from 'vitest';
import { adsBalance, adsTotals, advanceReceived, serviceFee } from './payments';
import type { Content, MarketingPlan, PaymentKind } from '../types';

const pay = (kind: PaymentKind, amount: number) => ({ id: kind + amount, kind, amount }) as MarketingPlan['payments'][number];
const plan = (payments: MarketingPlan['payments'], totalCost = 20000) => ({ id: 'p', totalCost, payments }) as unknown as MarketingPlan;
const ad = (id: string, amount: number, enabled = true, runs: number[] = [], spend = 0, leads = 0) =>
  ({
    id,
    planId: 'p',
    ads: {
      enabled,
      amount,
      results: { spend, leadsCount: leads, convertedCount: 1 },
      runs: runs.map((a, i) => ({ no: i + 1, amount: a, results: { spend: a - 10, leadsCount: 3, convertedCount: 1 } })),
    },
  }) as unknown as Content;

describe('service fee', () => {
  it('the advance can be any amount; the rest is due', () => {
    const p = plan([pay('advance', 8000)]);
    expect(advanceReceived(p)).toBe(true);
    expect(serviceFee(p)).toEqual({ fee: 20000, paid: 8000, due: 12000 });
  });
  it('remaining can be paid in parts until nothing is due', () => {
    expect(serviceFee(plan([pay('advance', 8000), pay('balance', 5000), pay('balance', 7000)])).due).toBe(0);
  });
  it('no advance means the work stays locked', () => {
    expect(advanceReceived(plan([pay('ads', 3000)]))).toBe(false);
  });
});

describe('ads money', () => {
  const p = plan([pay('ads', 3500), pay('ads', 3000)]);
  const contents = [ad('a', 2500, true, [1000]), ad('b', 1500), ad('c', 900, false)];
  it('paid minus every run of every ad that is on', () => {
    expect(adsBalance(p, contents)).toEqual({ paid: 6500, used: 5000, left: 1500 });
  });
  it("leaving one ad's current run out lets its amount be changed", () => {
    expect(adsBalance(p, contents, 'a').left).toBe(4000);
  });
  it('totals add up every run of the ad', () => {
    const t = adsTotals(ad('a', 2500, true, [1000], 2480, 14));
    expect(t).toMatchObject({ runs: 2, amount: 3500, spent: 2480 + 990, leads: 17, converted: 2 });
  });
});
