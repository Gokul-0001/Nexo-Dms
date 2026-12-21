import { useState } from 'react';
import { Plus, Search, Trash2, Wallet, X } from 'lucide-react';
import type { Payout } from '../types';
import { EARNING_LABEL, LINE_TONE } from '../constants';
import { ledgerOf, personTotals, sum, type LedgerLine } from '../lib/payroll';
import { PayoutForm } from '../components/PayoutForm';
import { api } from '@/shared/api/index';
import { cn } from '@/shared/lib/cn';
import { fmtDate, today } from '@/shared/lib/dates';
import { money } from '@/shared/lib/format';
import { useAll } from '@/shared/hooks/useAll';
import { useAuth } from '@/shared/hooks/auth';
import { useQuery } from '@/shared/hooks/useQuery';
import { useToast } from '@/shared/hooks/toast';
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
  useConfirm,
  usePagination,
} from '@/shared/ui';

const TYPE_LABEL: Record<LedgerLine['type'], string> = { ...EARNING_LABEL, payment: 'Payment', advance: 'Advance' };

export function PaymentsPage() {
  const q = useQuery(() => api.getPayroll());
  const { members, roles, clients, plans } = useAll();
  const { can } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [month, setMonth] = useState(today().slice(0, 7));
  const [search, setSearch] = useState('');
  const [person, setPerson] = useState('');
  const [type, setType] = useState('');
  const [client, setClient] = useState('');
  const [paying, setPaying] = useState<Partial<Payout> | null>(null);
  const data = q.data;
  const all = data ? ledgerOf(data) : [];
  const name = (id: string) => members.find((m) => m.id === id)?.name ?? '—';
  const clientName = (id?: string) => clients.find((c) => c.id === id)?.businessName ?? '';
  const term = search.trim().toLowerCase();
  const rows = all.filter(
    (l) =>
      (!month || l.date.startsWith(month)) &&
      (!person || l.memberId === person) &&
      (!type || (type === 'earned' ? !!l.e : type === 'paid' ? !!l.p : l.type === type)) &&
      (!client || (client === 'none' ? !l.e?.clientId : l.e?.clientId === client)) &&
      (!term ||
        `${name(l.memberId)} ${l.e?.label ?? ''} ${l.e?.note ?? ''} ${l.p?.reference ?? ''} ${l.p?.note ?? ''} ${clientName(l.e?.clientId)}`
          .toLowerCase()
          .includes(term)),
  );
  const pg = usePagination(rows, [month, person, type, client, search].join('|'));
  if (!data) return <PageHead title="Payment Tracking" sub="Loading…" />;

  const inMonth = <T extends { date: string }>(x: T) => x.date.startsWith(month);
  const paidMonth = data.payouts.filter((p) => p.kind === 'payment' && inMonth(p));
  const advMonth = data.payouts.filter((p) => p.kind === 'advance' && inMonth(p));
  const owed = members
    .map((m) => ({ m, b: personTotals(data, m.id).balance }))
    .filter((x) => x.b !== 0)
    .sort((a, b) => b.b - a.b);
  const owe = owed.filter((x) => x.b > 0);
  const monthName = new Date(`${month}-01T00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  // Project-wise team cost for the month: pay lines linked to a client, by client and plan.
  const projectLines = data.earnings.filter((e) => inMonth(e) && e.clientId);
  const byProject = [...new Set(projectLines.map((e) => `${e.clientId}|${e.planId ?? ''}`))]
    .map((k) => {
      const [cid, pid] = k.split('|');
      const lines = projectLines.filter((e) => e.clientId === cid && (e.planId ?? '') === pid);
      const plan = plans.find((p) => p.id === pid);
      return {
        k,
        client: clientName(cid),
        plan: plan ? `${plan.type} plan` : 'No plan',
        total: sum(lines),
        people: new Set(lines.map((l) => l.memberId)).size,
        items: lines.length,
      };
    })
    .sort((a, b) => b.total - a.total);
  const general = sum(data.earnings.filter((e) => inMonth(e) && !e.clientId));
  const filtered = !!(search || person || type || client);

  return (
    <div>
      <PageHead title="Payment Tracking" sub="Every payment, advance and pay line in one place, with what is still owed to each person.">
        <Input type="month" className="w-auto" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Month" />
        {can('payments', 'create') && (
          <Button onClick={() => setPaying({})}>
            <Plus className="size-4" /> Record payment
          </Button>
        )}
      </PageHead>

      <StatGrid>
        <StatCard
          icon="check"
          label={`Paid in ${monthName}`}
          value={money(sum(paidMonth))}
          tone="success"
          hint={`${paidMonth.length} payments`}
        />
        <StatCard
          icon="card"
          label="Advances given"
          value={money(sum(advMonth))}
          tone={advMonth.length ? 'warning' : 'default'}
          hint={`${advMonth.length} in ${monthName}`}
        />
        <StatCard
          icon="clock"
          label="Still to pay"
          value={money(sum(owe.map((x) => ({ amount: x.b }))))}
          tone={owe.length ? 'warning' : 'default'}
          hint={`${owe.length} people`}
        />
        <StatCard
          icon="trend"
          label="Team cost this month"
          value={money(sum(data.earnings.filter(inMonth)))}
          hint={`${money(general)} not linked to a client`}
        />
      </StatGrid>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <h3 className="m-0">Balances</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            What we owe each person right now (all months), and advances still to recover.
          </p>
          {owed.length === 0 ? (
            <Empty>Everyone is settled.</Empty>
          ) : (
            <ul className="m-0 mt-3 max-h-[320px] list-none divide-y divide-border overflow-auto rounded-xl border border-border p-0">
              {owed.map(({ m, b }) => (
                <li key={m.id} className="flex items-center gap-3 px-3 py-2">
                  <Avatar name={m.name} sm />
                  <span className="min-w-0 flex-1">
                    <b className="block text-sm">{m.name}</b>
                    <span className="text-xs text-muted-foreground">{roles.find((r) => r.id === m.roleId)?.name}</span>
                  </span>
                  <span className="text-right">
                    <b className={b > 0 ? 'text-warning' : 'text-danger'}>{money(Math.abs(b))}</b>
                    <span className="block text-[11px] text-muted-foreground">{b > 0 ? 'to pay' : 'advance to recover'}</span>
                  </span>
                  {b > 0 && can('payments', 'create') && (
                    <Button size="sm" variant="success" onClick={() => setPaying({ memberId: m.id, amount: b })}>
                      <Wallet className="size-4" /> Pay
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <h3 className="m-0">Cost by project</h3>
          <p className="mt-1 text-xs text-muted-foreground">Team pay in {monthName} linked to a client, by plan.</p>
          {byProject.length === 0 ? (
            <Empty>No pay linked to a client this month.</Empty>
          ) : (
            <div className="mt-3 max-h-[320px] overflow-auto">
              <Table>
                <thead>
                  <Tr>
                    <Th>Client · plan</Th>
                    <Th className="text-right">People</Th>
                    <Th className="text-right">Lines</Th>
                    <Th className="text-right">Cost</Th>
                  </Tr>
                </thead>
                <tbody>
                  {byProject.map((x) => (
                    <Tr key={x.k}>
                      <Td>
                        <b className="block text-sm">{x.client}</b>
                        <span className="text-xs text-muted-foreground">{x.plan}</span>
                      </Td>
                      <Td className="text-right">{x.people}</Td>
                      <Td className="text-right">{x.items}</Td>
                      <Td className="text-right font-semibold">{money(x.total)}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </div>
          )}
        </Card>
      </div>

      <Card>
        <h3 className="m-0 mb-3">All money movements</h3>
        <Filters className="items-center">
          <div className="relative !min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="w-full pl-9"
              placeholder="Search person, work, note or UTR"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select value={person} onChange={(e) => setPerson(e.target.value)}>
            <option value="">Everyone</option>
            {members
              .filter((m) => all.some((l) => l.memberId === m.id))
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
          </Select>
          <Select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All types</option>
            <option value="earned">Earned (all)</option>
            <option value="paid">Paid out (all)</option>
            {(Object.keys(TYPE_LABEL) as LedgerLine['type'][]).map((k) => (
              <option key={k} value={k}>
                {TYPE_LABEL[k]}
              </option>
            ))}
          </Select>
          <Select value={client} onChange={(e) => setClient(e.target.value)}>
            <option value="">All clients</option>
            <option value="none">Not for a client</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.businessName}
              </option>
            ))}
          </Select>
          {filtered && (
            <Button
              variant="ghost"
              size="sm"
              className="!min-w-0"
              onClick={() => {
                setSearch('');
                setPerson('');
                setType('');
                setClient('');
              }}
            >
              <X className="size-4" /> Clear
            </Button>
          )}
        </Filters>
        {rows.length === 0 ? (
          <Empty>Nothing in {monthName} for these filters.</Empty>
        ) : (
          <>
            <div className="overflow-auto">
              <Table>
                <thead>
                  <Tr>
                    <Th>Date</Th>
                    <Th>Person</Th>
                    <Th>Type</Th>
                    <Th>Details</Th>
                    <Th className="text-right">Earned</Th>
                    <Th className="text-right">Paid</Th>
                    <Th />
                  </Tr>
                </thead>
                <tbody>
                  {pg.pageRows.map((l) => (
                    <Tr key={l.id}>
                      <Td className="whitespace-nowrap">{fmtDate(l.date)}</Td>
                      <Td>
                        <span className="flex items-center gap-2 whitespace-nowrap">
                          <Avatar name={name(l.memberId)} sm /> {name(l.memberId)}
                        </span>
                      </Td>
                      <Td>
                        <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap', LINE_TONE[l.type])}>
                          {TYPE_LABEL[l.type]}
                        </span>
                      </Td>
                      <Td className="text-sm">
                        {l.e ? (
                          <>
                            {l.e.label}
                            {l.e.qty > 1 ? ` × ${l.e.qty}` : ''}
                            <span className="block text-xs text-muted-foreground">
                              {[clientName(l.e.clientId), l.e.note].filter(Boolean).join(' · ') || '—'}
                            </span>
                          </>
                        ) : (
                          <>
                            {l.p!.method}
                            <span className="block text-xs text-muted-foreground">
                              {[l.p!.reference, l.p!.note].filter(Boolean).join(' · ') || '—'}
                            </span>
                          </>
                        )}
                      </Td>
                      <Td className={cn('text-right whitespace-nowrap', l.e && l.amount < 0 && 'text-danger')}>
                        {l.e ? `${l.amount < 0 ? '−' : ''}${money(Math.abs(l.amount))}` : ''}
                      </Td>
                      <Td className="text-right font-semibold whitespace-nowrap">{l.p ? money(l.p.amount) : ''}</Td>
                      <Td className="w-8">
                        {(l.p ? can('payments', 'delete') : can('payroll', 'delete')) && (
                          <button
                            aria-label="Delete"
                            className="text-muted-foreground hover:text-danger"
                            onClick={() =>
                              confirm.ask(
                                `Delete this ${TYPE_LABEL[l.type].toLowerCase()} of ${money(Math.abs(l.amount))} for ${name(l.memberId)}?`,
                                async () => {
                                  if (l.p) await api.deletePayout(l.id);
                                  else await api.deleteEarning(l.id);
                                  toast('Deleted');
                                },
                              )
                            }
                          >
                            <Trash2 className="size-4" />
                          </button>
                        )}
                      </Td>
                    </Tr>
                  ))}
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
              unit="entries"
            />
          </>
        )}
      </Card>

      {paying && <PayoutForm data={data} defaults={paying} onClose={() => setPaying(null)} />}
      {confirm.node}
    </div>
  );
}
