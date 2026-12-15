import { useMemo, useState } from 'react';
import { isDone } from '@/features/marketing/lib/content';
import { GRACE_MS, publishDelay, stageDelay } from '@/features/marketing/lib/delay';
import { api } from '@/shared/api/index';
import { csv, download } from '@/shared/lib/csv';
import { durationText, fmtDT } from '@/shared/lib/dates';
import { money } from '@/shared/lib/format';
import { planQuota, planStatus } from '@/features/marketing/lib/plans';
import { useAll } from '@/shared/hooks/useAll';
import { useQuery } from '@/shared/hooks/useQuery';
import { Button, Card, Empty, PageHead, Table, Tabs, Td, Th, Tr } from '@/shared/ui';

type Tab = 'client' | 'plan' | 'team' | 'delay' | 'ads' | 'finance';

interface Table {
  head: string[];
  rows: (string | number)[][];
}

export function ReportsPage() {
  const { clients, plans, contents, members, loaded } = useAll();
  const inv = useQuery(() => api.listInvoices());
  const exp = useQuery(() => api.listExpenses());
  const [tab, setTab] = useState<Tab>('client');

  const t: Table | null = useMemo(() => {
    if (!loaded) return null;
    const cn = (id: string) => clients.find((c) => c.id === id)?.businessName ?? '';
    const mn = (id: string) => members.find((m) => m.id === id)?.name ?? '';
    const invs = inv.data ?? [];
    const exps = exp.data ?? [];
    const paidOf = (i: (typeof invs)[number]) => i.payments.reduce((s, p) => s + p.amount, 0);
    if (tab === 'client')
      return {
        head: [
          'Client',
          'Status',
          'Plans',
          'Content',
          'Posted',
          'Delayed stages',
          'Ads budget',
          'Leads',
          'Converted',
          'Invoiced',
          'Received',
        ],
        rows: clients.map((c) => {
          const cc = contents.filter((x) => x.clientId === c.id);
          const ci = invs.filter((i) => i.clientId === c.id);
          return [
            c.businessName,
            plans.some((p) => p.clientId === c.id && planStatus(p) === 'Active') ? 'Active' : 'Inactive',
            plans.filter((p) => p.clientId === c.id).length,
            cc.length,
            cc.filter((x) => x.publish.status === 'Posted').length,
            cc.flatMap((x) => x.stages).filter((s) => stageDelay(s) > GRACE_MS && s.status !== 'Skipped').length,
            money(cc.reduce((s, x) => s + (x.ads.enabled ? x.ads.amount : 0), 0)),
            cc.reduce((s, x) => s + (x.ads.results?.leadsCount ?? 0), 0),
            cc.reduce((s, x) => s + (x.ads.results?.convertedCount ?? 0), 0),
            money(ci.reduce((s, i) => s + i.amount, 0)),
            money(ci.reduce((s, i) => s + paidOf(i), 0)),
          ];
        }),
      };
    if (tab === 'plan')
      return {
        head: [
          'Client',
          'Plan',
          'Status',
          'Period',
          'Reels posted',
          'Posters posted',
          'Stories posted',
          'Service fee',
          'Ads spent / budget',
        ],
        rows: plans.map((p) => {
          const q = planQuota(p, contents);
          return [
            cn(p.clientId),
            p.type + (p.type === 'Custom' ? ` (${p.note})` : ''),
            planStatus(p),
            `${p.startDate} → ${p.endDate}`,
            `${q.reels.done}/${q.reels.total}`,
            `${q.posts.done}/${q.posts.total}`,
            `${q.stories.done}/${q.stories.total}`,
            money(p.totalCost),
            `${money(q.adsUsed)} / ${money(p.adsAmount)}`,
          ];
        }),
      };
    if (tab === 'team')
      return {
        head: ['Member', 'Open tasks', 'Completed', 'Late completions', 'Avg delay', 'Worst delay'],
        rows: members
          .filter((m) => m.active)
          .map((m) => {
            const ss = contents.flatMap((c) => c.stages).filter((s) => s.assigneeIds.includes(m.id));
            const done = ss.filter((s) => isDone(s) && s.status !== 'Skipped');
            const ds = done.map((s) => stageDelay(s));
            return [
              m.name,
              ss.filter((s) => !isDone(s)).length,
              done.length,
              ds.filter((d) => d > GRACE_MS).length,
              ds.length ? durationText(ds.reduce((a, b) => a + b, 0) / ds.length) : '—',
              ds.length && Math.max(...ds) > GRACE_MS ? durationText(Math.max(...ds)) : '—',
            ];
          }),
      };
    if (tab === 'delay') {
      const rows: (string | number)[][] = [];
      for (const c of contents) {
        for (const s of c.stages) {
          const d = stageDelay(s);
          if (d > GRACE_MS && s.status !== 'Skipped')
            rows.push([
              c.name,
              cn(c.clientId),
              s.name,
              s.assigneeIds.map(mn).join(', ') || '—',
              fmtDT(s.plannedAt),
              s.actualAt ? fmtDT(s.actualAt) : 'Pending',
              durationText(d),
            ]);
        }
        const pd = publishDelay(c);
        if (pd > GRACE_MS && c.publish.status !== 'Posted')
          rows.push([
            c.name,
            cn(c.clientId),
            'Publish (post)',
            mn(c.managerId),
            fmtDT(c.publish.scheduledAt),
            c.publish.postedAt ? fmtDT(c.publish.postedAt) : 'Not posted',
            durationText(pd),
          ]);
      }
      return { head: ['Content', 'Client', 'Stage', 'Assigned', 'Planned', 'Actual', 'Delay'], rows };
    }
    if (tab === 'ads')
      return {
        head: [
          'Content',
          'Client',
          'Amount',
          'Status',
          'Starts',
          'Ends',
          'Reach',
          'Clicks',
          'Spend',
          'Leads',
          'Converted',
          'Conversion %',
          'Cost / lead',
          'SMM amount',
        ],
        rows: contents
          .filter((c) => c.ads.enabled)
          .map((c) => {
            const r = c.ads.results;
            return [
              c.name,
              cn(c.clientId),
              money(c.ads.amount),
              c.ads.status,
              fmtDT(c.ads.startAt),
              fmtDT(c.ads.endAt),
              r?.reach ?? '—',
              r?.clicks ?? '—',
              r ? money(r.spend) : '—',
              r?.leadsCount ?? 0,
              r?.convertedCount ?? 0,
              r?.leadsCount ? `${Math.round(((r.convertedCount ?? 0) / r.leadsCount) * 100)}%` : '—',
              r?.leadsCount ? money(Math.round(r.spend / r.leadsCount)) : '—',
              r ? money(r.smmAmount ?? 0) : '—',
            ];
          }),
      };
    return {
      head: ['Client', 'Invoiced', 'Received', 'Outstanding', 'Expenses', 'Net (received − expenses)'],
      rows: clients.map((c) => {
        const i = invs.filter((x) => x.clientId === c.id);
        const a = i.reduce((s, x) => s + x.amount, 0);
        const r = i.reduce((s, x) => s + paidOf(x), 0);
        const e = exps.filter((x) => x.clientId === c.id).reduce((s, x) => s + x.amount, 0);
        return [c.businessName, money(a), money(r), money(a - r), money(e), money(r - e)];
      }),
    };
  }, [tab, loaded, clients, plans, contents, members, inv.data, exp.data]);

  return (
    <div>
      <PageHead title="Reports" sub="Client, plan, team, delay, ads and finance reports.">
        <Button
          variant="secondary"
          disabled={!t || t.rows.length === 0}
          onClick={() => t && download(`report-${tab}.csv`, csv([t.head, ...t.rows]))}
        >
          Export CSV
        </Button>
        <Button variant="secondary" onClick={() => window.print()}>
          Print
        </Button>
      </PageHead>
      <Tabs<Tab>
        tabs={[
          ['client', 'Client'],
          ['plan', 'Plan'],
          ['team', 'Team'],
          ['delay', 'Delay'],
          ['ads', 'Ads & Leads'],
          ['finance', 'Finance'],
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'delay' && (
        <div className="mb-2.5 text-xs text-muted-foreground">
          Delay = actual time minus planned time. Anything under 30 minutes is not counted.
        </div>
      )}
      <Card>
        {!t || t.rows.length === 0 ? (
          <Empty>Nothing to report.</Empty>
        ) : (
          <div className="overflow-auto">
            <Table>
              <thead>
                <Tr>
                  {t.head.map((h) => (
                    <Th key={h}>{h}</Th>
                  ))}
                </Tr>
              </thead>
              <tbody>
                {t.rows.map((r, i) => (
                  <Tr key={i}>
                    {r.map((v, j) => (
                      <Td key={j}>{j === 0 ? <b>{v}</b> : v}</Td>
                    ))}
                  </Tr>
                ))}
              </tbody>
            </Table>
          </div>
        )}
      </Card>
    </div>
  );
}
