import { useMemo, useState } from 'react';
import { ChevronDown, Plus, Search, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { PlanForm } from '@/features/marketing/components/PlanForm';
import { fmtDate } from '@/shared/lib/dates';
import { money } from '@/shared/lib/format';
import { planLabel, planQuota, planStatus } from '@/features/marketing/lib/plans';
import { useAll } from '@/shared/hooks/useAll';
import { useAuth } from '@/shared/hooks/auth';
import { cn } from '@/shared/lib/cn';
import { Button, Card, Empty, Input, initials, PageHead, Pagination, Select, Table, Tag, Td, Th, Tr, usePagination } from '@/shared/ui';

/** Marketing plans grouped by client, with search, filters and pagination by client. */
export function PlanList() {
  const nav = useNavigate();
  const { clients, plans, contents } = useAll();
  const { can } = useAuth();
  const [form, setForm] = useState<{ clientId?: string } | null>(null);
  const [q, setQ] = useState('');
  const [cf, setCf] = useState('');
  const [sf, setSf] = useState('');
  const [tf, setTf] = useState('');
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const byId = (id: string) => clients.find((c) => c.id === id);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return plans
      .filter((p) => {
        const c = byId(p.clientId);
        const text = [c?.businessName, c?.code, c?.shortCode, p.type, p.note].join(' ').toLowerCase();
        return (!term || text.includes(term)) && (!cf || p.clientId === cf) && (!sf || planStatus(p) === sf) && (!tf || p.type === tf);
      })
      .sort(
        (a, b) =>
          (byId(a.clientId)?.businessName ?? '').localeCompare(byId(b.clientId)?.businessName ?? '') ||
          b.startDate.localeCompare(a.startDate),
      );
  }, [plans, clients, q, cf, sf, tf]); // eslint-disable-line react-hooks/exhaustive-deps
  const groups = useMemo(() => {
    const list = clients
      .filter((c) => !cf || c.id === cf)
      .map((c) => ({ c, ps: rows.filter((p) => p.clientId === c.id) }))
      .filter((g) => g.ps.length > 0 || (!q && !sf && !tf));
    return list.sort((a, b) => a.c.businessName.localeCompare(b.c.businessName));
  }, [clients, rows, cf, q, sf, tf]);
  const pg = usePagination(groups, [q, cf, sf, tf].join('|'), 5);
  const filtered = !!(q || cf || sf || tf);

  return (
    <div>
      <PageHead title="Marketing Plans" sub="Plans grouped by client. Click a plan to open it.">
        {can('plans', 'create') && <Button onClick={() => setForm({})}>+ New plan</Button>}
      </PageHead>
      <Card>
        <div className="mb-3.5 flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search by client, client ID, plan type or note…"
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
          <Select className="w-auto min-w-[150px]" value={tf} onChange={(e) => setTf(e.target.value)}>
            <option value="">All plan types</option>
            {['Basic', 'Medium', 'Advanced', 'Custom'].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
          <Select className="w-auto min-w-[150px]" value={sf} onChange={(e) => setSf(e.target.value)}>
            <option value="">All statuses</option>
            {['Draft', 'Active', 'Paused', 'Completed', 'Cancelled'].map((s) => (
              <option key={s}>{s}</option>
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
                setTf('');
              }}
            >
              <X className="size-4" />
              Clear
            </Button>
          )}
        </div>
        {groups.length === 0 ? (
          <Empty>No plans match your search.</Empty>
        ) : (
          <>
            <div className="grid gap-3">
              {pg.pageRows.map(({ c, ps }) => {
                const open = !closed[c.id];
                const running = ps.filter((p) => planStatus(p) === 'Active').length;
                return (
                  <section key={c.id} className="overflow-hidden rounded-xl border border-border">
                    <div
                      className="flex cursor-pointer flex-wrap items-center gap-3 bg-muted/60 px-4 py-3 hover:bg-muted"
                      onClick={() => setClosed({ ...closed, [c.id]: open })}
                    >
                      <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/15 text-xs font-bold text-primary">
                        {initials(c.businessName)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <b>{c.businessName}</b>
                          <Tag s={c.active ? 'Active' : 'Inactive'} />
                        </div>
                        <div className="text-xs text-muted-foreground">
                          <span className="font-mono">{c.code}</span> · {ps.length} plan{ps.length === 1 ? '' : 's'}
                          {running ? ` · ${running} running` : ''}
                        </div>
                      </div>
                      <div className="ml-auto flex items-center gap-2">
                        {can('plans', 'create') && (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setForm({ clientId: c.id });
                            }}
                          >
                            <Plus className="size-4" />
                            Plan
                          </Button>
                        )}
                        <ChevronDown className={cn('size-5 text-muted-foreground transition-transform', !open && '-rotate-90')} />
                      </div>
                    </div>
                    {open &&
                      (ps.length === 0 ? (
                        <p className="px-4 py-3 text-muted-foreground">No plans yet.</p>
                      ) : (
                        <div className="overflow-auto">
                          <Table>
                            <thead>
                              <Tr>
                                <Th className="pl-4">Plan</Th>
                                <Th>Period</Th>
                                <Th>Posted</Th>
                                <Th>Cost</Th>
                                <Th>Status</Th>
                              </Tr>
                            </thead>
                            <tbody>
                              {ps.map((p) => {
                                const qt = planQuota(p, contents);
                                const n = p.reels + p.posts + p.stories;
                                const used = qt.reels.done + qt.posts.done + qt.stories.done;
                                return (
                                  <Tr
                                    className="cursor-pointer hover:[&>td]:bg-muted"
                                    key={p.id}
                                    onClick={() => nav('/marketing/plans/' + p.id)}
                                  >
                                    <Td className="pl-4">
                                      <Link
                                        className="font-semibold hover:text-primary"
                                        to={'/marketing/plans/' + p.id}
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        {planLabel(p)}
                                      </Link>
                                      {p.note && <div className="max-w-[320px] truncate text-xs text-muted-foreground">{p.note}</div>}
                                    </Td>
                                    <Td className="whitespace-nowrap">
                                      {fmtDate(p.startDate)} → {fmtDate(p.endDate)}
                                    </Td>
                                    <Td>
                                      <div className="flex items-center gap-2">
                                        <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
                                          <div
                                            className="h-full bg-primary"
                                            style={{ width: `${n ? Math.min(100, (used / n) * 100) : 0}%` }}
                                          />
                                        </div>
                                        <span className="text-xs text-muted-foreground">
                                          {used}/{n}
                                        </span>
                                      </div>
                                    </Td>
                                    <Td className="whitespace-nowrap">{money(p.totalCost)}</Td>
                                    <Td>
                                      <Tag s={planStatus(p)} />
                                    </Td>
                                  </Tr>
                                );
                              })}
                            </tbody>
                          </Table>
                        </div>
                      ))}
                  </section>
                );
              })}
            </div>
            <Pagination
              page={pg.page}
              pages={pg.pages}
              size={pg.size}
              total={pg.total}
              onPage={pg.setPage}
              onSize={pg.setSize}
              sizes={[5, 10, 20]}
              unit="clients"
            />
          </>
        )}
      </Card>
      {form && <PlanForm clientId={form.clientId} onClose={() => setForm(null)} />}
    </div>
  );
}
