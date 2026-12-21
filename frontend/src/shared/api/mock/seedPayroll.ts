import type { Earning, PayProfile, PayRate, PayrollData, Payout } from '@/features/payroll/types';
import { toDay } from '@/shared/lib/dates';

/** Rate card from the agency's pay rules, demo pay setup and a few months of pay. */
export function buildPayrollSeed(): PayrollData {
  const now = new Date();
  const D = (n: number) => toDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() + n));
  const M = (back: number) => toDay(new Date(now.getFullYear(), now.getMonth() - back, 1));

  const rates: PayRate[] = [
    { id: 'rt_ads', group: 'Meta Ads', name: 'Meta Ads running', min: 1500, max: 2000, unit: 'project' },
    { id: 'rt_mgr', group: 'Management', name: 'Project management', min: 1000, max: 2000, unit: 'project' },
    { id: 'rt_ed_basic', group: 'Video editing & services', name: 'Basic', min: 250, max: 250, unit: 'video', stages: ['edit', 'design'] },
    {
      id: 'rt_ed_medium',
      group: 'Video editing & services',
      name: 'Medium',
      min: 400,
      max: 400,
      unit: 'video',
      stages: ['edit', 'design'],
    },
    { id: 'rt_ed_ai', group: 'Video editing & services', name: 'AI editing', min: 600, max: 600, unit: 'video', stages: ['edit'] },
    { id: 'rt_shoot', group: 'Camera', name: 'Video shoot', min: 1000, max: 4500, unit: 'shoot', stages: ['shoot'] },
  ];
  const editing = ['rt_ed_basic', 'rt_ed_medium', 'rt_ed_ai'];
  const p = (memberId: string, type: PayProfile['type'], salary: number, rateIds: string[] = [], note?: string): PayProfile => ({
    memberId,
    type,
    salary,
    rateIds,
    note,
  });
  const profiles: PayProfile[] = [
    p('m_aarav', 'none', 0, [], 'Owner'),
    p('m_vikram', 'both', 35000, ['rt_mgr']),
    p('m_diya', 'monthly', 18000),
    p('m_karan', 'per-work', 0, ['rt_shoot']),
    p('m_rohit', 'per-work', 0, ['rt_shoot']),
    p('m_meera', 'per-work', 0, editing),
    p('m_sana', 'per-work', 0, editing),
    p('m_isha', 'per-work', 0, ['rt_ed_basic', 'rt_ed_medium']),
    p('m_nisha', 'monthly', 20000),
    p('m_arjun', 'per-work', 0, ['rt_ads']),
    p('m_priya', 'monthly', 25000),
    p('m_rahul', 'monthly', 15000),
  ];

  let n = 0;
  const at = `${D(0)}T09:00`;
  const e = (
    memberId: string,
    kind: Earning['kind'],
    date: string,
    label: string,
    qty: number,
    rate: number,
    extra: Partial<Earning> = {},
  ): Earning => ({
    id: `er${++n}`,
    memberId,
    kind,
    date,
    label,
    qty,
    rate,
    amount: (kind === 'deduction' ? -1 : 1) * qty * rate,
    createdBy: 'm_priya',
    createdAt: at,
    ...extra,
  });
  const bloom = { clientId: 'c_bloom', planId: 'p_bloom' };
  const urban = { clientId: 'c_urban', planId: 'p_urban' };
  const fit = { clientId: 'c_fitzone', planId: 'p_fit' };
  const earnings: Earning[] = [
    // Last month
    ...['m_vikram', 'm_diya', 'm_nisha', 'm_priya', 'm_rahul'].map((id) =>
      e(id, 'salary', M(1), 'Monthly salary', 1, profiles.find((x) => x.memberId === id)!.salary),
    ),
    e('m_karan', 'work', D(-34), 'Video shoot', 2, 3000, { ...bloom, rateId: 'rt_shoot' }),
    e('m_meera', 'work', D(-33), 'Video editing · Medium', 6, 400, { ...bloom, rateId: 'rt_ed_medium' }),
    e('m_arjun', 'work', D(-30), 'Meta Ads running', 1, 2000, { ...fit, rateId: 'rt_ads' }),
    // This month
    ...['m_vikram', 'm_diya', 'm_nisha', 'm_priya', 'm_rahul'].map((id) =>
      e(id, 'salary', M(0), 'Monthly salary', 1, profiles.find((x) => x.memberId === id)!.salary),
    ),
    e('m_vikram', 'work', D(-6), 'Project management', 1, 1500, { ...urban, rateId: 'rt_mgr' }),
    e('m_karan', 'work', D(-8), 'Video shoot', 1, 4500, { ...urban, rateId: 'rt_shoot', note: 'Full day salon shoot' }),
    e('m_karan', 'allowance', D(-8), 'Travel allowance', 1, 600, urban),
    e('m_rohit', 'work', D(-5), 'Video shoot', 1, 1500, { ...bloom, rateId: 'rt_shoot' }),
    e('m_meera', 'work', D(-4), 'Video editing · Basic', 5, 250, { ...bloom, rateId: 'rt_ed_basic' }),
    e('m_meera', 'work', D(-3), 'Video editing · AI editing', 2, 600, { ...urban, rateId: 'rt_ed_ai' }),
    e('m_sana', 'work', D(-6), 'Video editing · Medium', 4, 400, { ...urban, rateId: 'rt_ed_medium' }),
    e('m_isha', 'work', D(-2), 'Video editing · Basic', 6, 250, { ...fit, rateId: 'rt_ed_basic', note: 'Posters' }),
    e('m_arjun', 'work', D(-7), 'Meta Ads running', 1, 1500, { ...bloom, rateId: 'rt_ads' }),
    e('m_arjun', 'work', D(-7), 'Meta Ads running', 1, 1800, { ...urban, rateId: 'rt_ads' }),
    e('m_nisha', 'bonus', D(-1), 'Festive bonus', 1, 2000),
    e('m_rohit', 'deduction', D(-5), 'Damaged lens cover', 1, 300),
  ];

  let k = 0;
  const pay = (memberId: string, kind: Payout['kind'], date: string, amount: number, method = 'UPI', note?: string): Payout => ({
    id: `po${++k}`,
    memberId,
    kind,
    date,
    amount,
    method,
    reference: method === 'Cash' ? '' : `UTR${String(482910 + k * 137)}`,
    note,
    createdBy: 'm_priya',
    createdAt: at,
  });
  const payouts: Payout[] = [
    ...['m_vikram', 'm_diya', 'm_nisha', 'm_priya', 'm_rahul'].map((id) =>
      pay(id, 'payment', D(-25), profiles.find((x) => x.memberId === id)!.salary, 'Bank transfer', 'Salary'),
    ),
    pay('m_karan', 'payment', D(-28), 6000),
    pay('m_meera', 'payment', D(-28), 2400),
    pay('m_arjun', 'payment', D(-27), 2000),
    pay('m_karan', 'advance', D(-10), 2000, 'Cash', 'Advance before salon shoot'),
    pay('m_sana', 'advance', D(-9), 2500, 'UPI', 'Personal advance'),
    pay('m_meera', 'payment', D(-2), 1250),
  ];

  return { rates, profiles, earnings, payouts };
}
