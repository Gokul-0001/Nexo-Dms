import { useMemo, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import type { LeadPriority, LeadStatus } from '../types';
import {
  LEAD_PRIORITIES,
  LEAD_SERVICES,
  LEAD_SOURCES,
  LEAD_STATUSES,
  LEAD_STATUS_DOT,
  LEAD_STATUS_TONE,
  OPEN_STATUSES,
  PRIORITY_STYLE,
  serviceName,
} from '../constants';
import { followUpDue } from '../lib/sales';
import { LeadForm } from '../components/LeadForm';
import { LeadView } from '../components/LeadView';
import { api } from '@/shared/api/index';
import { addDays, fmtDate, today } from '@/shared/lib/dates';
import { money } from '@/shared/lib/format';
import { cn } from '@/shared/lib/cn';
import { useAll } from '@/shared/hooks/useAll';
import { useAuth } from '@/shared/hooks/auth';
import { useQuery } from '@/shared/hooks/useQuery';
import {
  Avatar,
  Button,
  Card,
  Empty,
  Filters,
  Input,
  PageHead,
  Pagination,
  Select,
  StatCard,
  StatGrid,
  Table,
  Td,
  Th,
  Tr,
  usePagination,
} from '@/shared/ui';

type FollowFilter = '' | 'due' | 'week' | 'none';

export function LeadsPage() {
  const leadsQ = useQuery(() => api.listSalesLeads());
  const meetingsQ = useQuery(() => api.listMeetings());
  const { members } = useAll();
  const { can } = useAuth();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'' | 'open' | LeadStatus>('');
  const [source, setSource] = useState('');
  const [priority, setPriority] = useState('');
  const [service, setService] = useState('');
  const [company, setCompany] = useState('');
  const [follow, setFollow] = useState<FollowFilter>('');
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState('');

  const t = today();
  const month = t.slice(0, 7);
  const leads = useMemo(() => leadsQ.data ?? [], [leadsQ.data]);
  const name = (id: string) => members.find((m) => m.id === id)?.name ?? '—';
  const companies = [...new Set(leads.map((l) => l.company.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));

  const term = q.trim().toLowerCase();
  const rows = leads
    .filter((l) => {
      if (status === 'open' ? !OPEN_STATUSES.includes(l.status) : status && l.status !== status) return false;
      if (source && l.source !== source) return false;
      if (priority && l.priority !== priority) return false;
      if (service && !l.services.includes(service)) return false;
      if (company && (company === '-' ? !!l.company.trim() : l.company.trim() !== company)) return false;
      if (follow === 'due' && !followUpDue(l, t)) return false;
      if (follow === 'week' && !(OPEN_STATUSES.includes(l.status) && l.nextFollowUp && l.nextFollowUp <= addDays(t, 7))) return false;
      if (follow === 'none' && (l.nextFollowUp || !OPEN_STATUSES.includes(l.status))) return false;
      return !term || [l.code, l.name, l.company, l.phone, l.email, l.city].join(' ').toLowerCase().includes(term);
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const pg = usePagination(rows, [q, status, source, priority, service, company, follow].join('|'));
  const filtered = !!(q || status || source || priority || service || company || follow);
  const clear = () => {
    setQ('');
    setStatus('');
    setSource('');
    setPriority('');
    setService('');
    setCompany('');
    setFollow('');
  };

  const open = leads.filter((l) => OPEN_STATUSES.includes(l.status));
  const won = leads.filter((l) => l.status === 'Converted' && (l.convertedAt ?? '').startsWith(month));
  const closed = leads.filter((l) => l.status === 'Converted' || l.status === 'Lost');
  const rate = closed.length ? Math.round((leads.filter((l) => l.status === 'Converted').length / closed.length) * 100) : 0;
  const due = open.filter((l) => followUpDue(l, t));
  const lead = leads.find((l) => l.id === openId);

  return (
    <div>
      <PageHead title="Leads" sub="For the sales team. A converted lead stays here; clients are added separately on the Clients page.">
        {can('leads', 'create') && (
          <Button onClick={() => setAdding(true)}>
            <Plus className="size-4" /> Add lead
          </Button>
        )}
      </PageHead>

      <StatGrid>
        <StatCard icon="leads" label="Open leads" value={open.length} hint={`${leads.length} in total`} />
        <StatCard
          icon="alert"
          label="High priority"
          value={open.filter((l) => l.priority === 'High').length}
          tone="danger"
          hint="open leads"
        />
        <StatCard
          icon="clock"
          label="Follow-ups due"
          value={due.length}
          tone={due.length ? 'warning' : 'default'}
          hint="today or already late"
        />
        <StatCard
          icon="check"
          label="Converted this month"
          value={won.length}
          tone="success"
          hint={closed.length ? `${rate}% of closed leads won` : undefined}
        />
      </StatGrid>

      <Card>
        {/* Pipeline: how many leads at each status. Click to filter. */}
        <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
          {LEAD_STATUSES.map((s) => {
            const n = leads.filter((l) => l.status === s).length;
            const on = status === s;
            return (
              <button
                key={s}
                onClick={() => setStatus(on ? '' : s)}
                className={cn(
                  'rounded-xl border p-3 text-left transition',
                  on ? 'border-primary bg-primary/10' : 'border-transparent bg-muted/70 hover:border-border',
                )}
              >
                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span className={cn('size-2 rounded-full', LEAD_STATUS_DOT[s])} /> {s}
                </span>
                <b className="mt-1 block text-xl">{n}</b>
              </button>
            );
          })}
        </div>

        <Filters className="items-center">
          <div className="relative !min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="w-full pl-9"
              placeholder="Search name, company, phone, email, city or LD-…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <Select value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
            <option value="">All statuses</option>
            <option value="open">Open (not closed)</option>
            {LEAD_STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
          <Select value={priority} onChange={(e) => setPriority(e.target.value)}>
            <option value="">Any priority</option>
            {LEAD_PRIORITIES.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </Select>
          <Select value={source} onChange={(e) => setSource(e.target.value)}>
            <option value="">All sources</option>
            {LEAD_SOURCES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
          <Select value={service} onChange={(e) => setService(e.target.value)}>
            <option value="">All services</option>
            {LEAD_SERVICES.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </Select>
          <Select value={follow} onChange={(e) => setFollow(e.target.value as FollowFilter)}>
            <option value="">Any follow-up</option>
            <option value="due">Due today or late</option>
            <option value="week">Due in 7 days</option>
            <option value="none">No follow-up set</option>
          </Select>
          <Select value={company} onChange={(e) => setCompany(e.target.value)} aria-label="Client">
            <option value="">All clients</option>
            <option value="-">No company name</option>
            {companies.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
          {filtered && (
            <Button variant="ghost" size="sm" className="!min-w-0" onClick={clear}>
              <X className="size-4" /> Clear
            </Button>
          )}
        </Filters>

        {rows.length === 0 ? (
          <Empty>{leads.length ? 'No leads match these filters.' : 'No leads yet. Click Add lead to add the first one.'}</Empty>
        ) : (
          <>
            <div className="overflow-auto">
              <Table>
                <thead>
                  <Tr>
                    <Th>Lead</Th>
                    <Th>Contact</Th>
                    <Th>Services</Th>
                    <Th>Status</Th>
                    <Th>Priority</Th>
                    <Th className="text-right">Budget</Th>
                    <Th>Follow-up</Th>
                    <Th>Owner</Th>
                  </Tr>
                </thead>
                <tbody>
                  {pg.pageRows.map((l) => {
                    const late = followUpDue(l, t);
                    return (
                      <Tr key={l.id} className="cursor-pointer hover:[&>td]:bg-muted" onClick={() => setOpenId(l.id)}>
                        <Td>
                          <b className="block">{l.name}</b>
                          <span className="text-xs text-muted-foreground">
                            <span className="font-mono text-primary">{l.code}</span>
                            {l.company ? ` · ${l.company}` : ''}
                          </span>
                        </Td>
                        <Td className="whitespace-nowrap">
                          {l.phone}
                          <div className="max-w-[180px] truncate text-xs text-muted-foreground">{l.email || l.city || '—'}</div>
                        </Td>
                        <Td>
                          <div className="flex max-w-[220px] flex-wrap gap-1">
                            {l.services.slice(0, 2).map((s) => (
                              <span key={s} className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap">
                                {serviceName(s)}
                              </span>
                            ))}
                            {l.services.length > 2 && (
                              <span
                                className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground"
                                title={l.services.map(serviceName).join(', ')}
                              >
                                +{l.services.length - 2}
                              </span>
                            )}
                          </div>
                        </Td>
                        <Td>
                          <span
                            className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap', LEAD_STATUS_TONE[l.status])}
                          >
                            {l.status}
                          </span>
                        </Td>
                        <Td className="whitespace-nowrap">
                          <PriorityTag p={l.priority} />
                        </Td>
                        <Td className="text-right whitespace-nowrap">{l.budget ? money(l.budget) : '—'}</Td>
                        <Td className="whitespace-nowrap">
                          {OPEN_STATUSES.includes(l.status) && l.nextFollowUp ? (
                            <span className={cn('text-sm', late ? 'font-semibold text-warning' : 'text-muted-foreground')}>
                              {l.nextFollowUp === t ? 'Today' : fmtDate(l.nextFollowUp)}
                              {late && l.nextFollowUp < t && <span className="block text-[11px] text-danger">late</span>}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </Td>
                        <Td>
                          <span className="flex items-center gap-1.5 whitespace-nowrap">
                            <Avatar name={name(l.ownerId)} sm /> {name(l.ownerId)}
                          </span>
                        </Td>
                      </Tr>
                    );
                  })}
                </tbody>
              </Table>
            </div>
            <Pagination
              page={pg.page}
              pages={pg.pages}
              size={pg.size}
              total={pg.total}
              onPage={pg.setPage}
              onSize={pg.setSize}
              unit="leads"
            />
          </>
        )}
      </Card>

      {adding && <LeadForm onClose={() => setAdding(false)} onSaved={(l) => setOpenId(l.id)} />}
      {lead && <LeadView key={lead.id} lead={lead} meetings={meetingsQ.data ?? []} onClose={() => setOpenId('')} />}
    </div>
  );
}

function PriorityTag({ p }: { p: LeadPriority }) {
  const P = PRIORITY_STYLE[p];
  return (
    <span className={cn('flex items-center gap-1.5 text-sm font-medium', P.text)}>
      <P.icon className="size-4" /> {p}
    </span>
  );
}
