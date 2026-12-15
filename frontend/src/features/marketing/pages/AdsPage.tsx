import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { ADS_STATUSES } from '@/features/marketing/constants';
import { FORMAT_LABEL } from '@/features/marketing/lib/content';
import type { Content, Format } from '@/features/marketing/types';
import { fmtDate } from '@/shared/lib/dates';
import { money } from '@/shared/lib/format';
import { useAll } from '@/shared/hooks/useAll';
import { useContentUI } from '@/features/marketing/components/content/useContentUI';
import {
  Button,
  Card,
  Empty,
  Input,
  PageHead,
  Pagination,
  Select,
  StatCard,
  StatGrid,
  Table,
  Tag,
  Td,
  Th,
  Tr,
  usePagination,
} from '@/shared/ui';

/** Numbers for one campaign: what was approved, what was spent, how many leads came in. */
const pct = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : '—');

const numbers = (c: Content) => {
  const r = c.ads.results;
  const spent = r?.spend ?? 0;
  const leads = r?.leadsCount ?? 0;
  const converted = r?.convertedCount ?? 0;
  return { approved: c.ads.amount || 0, spent, leads, converted, smm: r?.smmAmount ?? 0, cpl: leads ? Math.round(spent / leads) : 0 };
};

/** Meta Ads across all clients, as numbers only: amount, spend, leads count, cost per lead. */
export function AdsPage() {
  const { clients, contents } = useAll();
  const ui = useContentUI();
  const [q, setQ] = useState('');
  const [cf, setCf] = useState('');
  const [sf, setSf] = useState('');
  const [ff, setFf] = useState('');
  const [mf, setMf] = useState('');
  const clientName = (id: string) => clients.find((x) => x.id === id)?.businessName ?? '';

  const allAds = useMemo(() => contents.filter((c) => c.ads.enabled), [contents]);
  const months = useMemo(
    () => [...new Set(allAds.map((c) => (c.ads.startAt || c.publish.scheduledAt).slice(0, 7)).filter(Boolean))].sort().reverse(),
    [allAds],
  );
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return allAds
      .filter(
        (c) =>
          (!cf || c.clientId === cf) &&
          (!sf || c.ads.status === sf) &&
          (!ff || c.format === ff) &&
          (!mf || (c.ads.startAt || c.publish.scheduledAt).startsWith(mf)) &&
          (!t || [c.name, c.code, clientName(c.clientId)].some((x) => x?.toLowerCase().includes(t))),
      )
      .sort((a, b) => (b.ads.startAt || '').localeCompare(a.ads.startAt || ''));
  }, [allAds, q, cf, sf, ff, mf]); // eslint-disable-line react-hooks/exhaustive-deps
  const pg = usePagination(rows, [q, cf, sf, ff, mf].join('|'));
  const filtered = !!(q || cf || sf || ff || mf);

  const tot = rows.reduce(
    (s, c) => {
      const n = numbers(c);
      return {
        approved: s.approved + n.approved,
        spent: s.spent + n.spent,
        leads: s.leads + n.leads,
        converted: s.converted + n.converted,
        smm: s.smm + n.smm,
      };
    },
    { approved: 0, spent: 0, leads: 0, converted: 0, smm: 0 },
  );

  return (
    <div>
      <PageHead
        title="Ads & Leads"
        sub="How much was spent on Meta Ads, how many leads came in, how many became customers, and the cost per lead."
      />
      <StatGrid>
        <StatCard label="Campaigns" icon="ads" value={rows.length} />
        <StatCard label="Ad amount spent" icon="money" value={money(tot.spent)} hint={`of ${money(tot.approved)} approved`} />
        <StatCard
          label="Leads"
          icon="leads"
          value={tot.leads}
          hint={`Avg cost per lead ${tot.leads ? money(Math.round(tot.spent / tot.leads)) : '—'}`}
        />
        <StatCard
          label="Converted"
          icon="check"
          value={tot.converted}
          hint={`${pct(tot.converted, tot.leads)} of leads became customers`}
        />
      </StatGrid>
      <Card>
        <div className="mb-3.5 flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search by content, content ID or client…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <Select className="w-auto min-w-[150px]" value={cf} onChange={(e) => setCf(e.target.value)}>
            <option value="">All clients</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.businessName}
              </option>
            ))}
          </Select>
          <Select className="w-auto min-w-[140px]" value={sf} onChange={(e) => setSf(e.target.value)}>
            <option value="">All statuses</option>
            {ADS_STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
          <Select className="w-auto min-w-[120px]" value={ff} onChange={(e) => setFf(e.target.value)}>
            <option value="">All formats</option>
            {(Object.keys(FORMAT_LABEL) as Format[]).map((f) => (
              <option key={f} value={f}>
                {FORMAT_LABEL[f]}
              </option>
            ))}
          </Select>
          <Select className="w-auto min-w-[130px]" value={mf} onChange={(e) => setMf(e.target.value)}>
            <option value="">All months</option>
            {months.map((m) => (
              <option key={m} value={m}>
                {new Date(m + '-01').toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}
              </option>
            ))}
          </Select>
          {filtered && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setQ('');
                setCf('');
                setSf('');
                setFf('');
                setMf('');
              }}
            >
              <X className="size-4" />
              Clear
            </Button>
          )}
        </div>

        {rows.length === 0 ? (
          <Empty>{filtered ? 'No campaigns match these filters.' : 'No ads yet. Turn on Meta Ads inside any reel, poster or story.'}</Empty>
        ) : (
          <>
            <div className="overflow-auto">
              <Table>
                <thead>
                  <Tr>
                    <Th>Content</Th>
                    <Th>Client</Th>
                    <Th>Status</Th>
                    <Th>Runs</Th>
                    <Th className="text-right">Approved</Th>
                    <Th className="text-right">Spent</Th>
                    <Th className="text-right">Leads</Th>
                    <Th className="text-right">Converted</Th>
                    <Th className="text-right">Conversion</Th>
                    <Th className="text-right">Cost / lead</Th>
                    <Th className="text-right">SMM amount</Th>
                  </Tr>
                </thead>
                <tbody>
                  {pg.pageRows.map((c) => {
                    const n = numbers(c);
                    return (
                      <Tr className="cursor-pointer hover:[&>td]:bg-muted" key={c.id} onClick={() => ui.open(c.id, 'ads')}>
                        <Td>
                          <b>{c.name}</b>
                          <div className="text-xs text-muted-foreground">
                            {c.code} · {FORMAT_LABEL[c.format]}
                          </div>
                        </Td>
                        <Td>{clientName(c.clientId)}</Td>
                        <Td>
                          <Tag s={c.ads.status} />
                        </Td>
                        <Td className="text-xs whitespace-nowrap">
                          {c.ads.startAt ? fmtDate(c.ads.startAt) : '—'}
                          <div className="text-muted-foreground">to {c.ads.endAt ? fmtDate(c.ads.endAt) : '—'}</div>
                        </Td>
                        <Td className="text-right">{money(n.approved)}</Td>
                        <Td className="text-right">{n.spent ? money(n.spent) : '—'}</Td>
                        <Td className="text-right font-semibold">{n.leads || '—'}</Td>
                        <Td className="text-right font-semibold text-success">{n.leads ? n.converted : '—'}</Td>
                        <Td className="text-right">{pct(n.converted, n.leads)}</Td>
                        <Td className="text-right">{n.cpl ? money(n.cpl) : '—'}</Td>
                        <Td className="text-right">{n.smm ? money(n.smm) : '—'}</Td>
                      </Tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <Tr className="[&>td]:border-t-2 [&>td]:font-semibold">
                    <Td colSpan={4}>Total ({rows.length} campaigns)</Td>
                    <Td className="text-right">{money(tot.approved)}</Td>
                    <Td className="text-right">{money(tot.spent)}</Td>
                    <Td className="text-right">{tot.leads}</Td>
                    <Td className="text-right text-success">{tot.converted}</Td>
                    <Td className="text-right">{pct(tot.converted, tot.leads)}</Td>
                    <Td className="text-right">{tot.leads ? money(Math.round(tot.spent / tot.leads)) : '—'}</Td>
                    <Td className="text-right">{money(tot.smm)}</Td>
                  </Tr>
                </tfoot>
              </Table>
            </div>
            <Pagination
              page={pg.page}
              pages={pg.pages}
              size={pg.size}
              total={pg.total}
              onPage={pg.setPage}
              onSize={pg.setSize}
              unit="campaigns"
            />
          </>
        )}
      </Card>
      {ui.node}
    </div>
  );
}
