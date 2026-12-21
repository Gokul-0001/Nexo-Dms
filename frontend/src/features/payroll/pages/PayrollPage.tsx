import { useState } from 'react';
import { CalendarPlus, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import type { Earning, PayRate, PayType } from '../types';
import { PAY_TYPE_LABEL, UNIT_LABEL, rateText } from '../constants';
import { personTotals, sum } from '../lib/payroll';
import { EarningForm } from '../components/EarningForm';
import { PersonPay } from '../components/PersonPay';
import { DONE } from '@/features/marketing/lib/content';
import { api } from '@/shared/api/index';
import { fmtDate, today } from '@/shared/lib/dates';
import { money } from '@/shared/lib/format';
import { useAll } from '@/shared/hooks/useAll';
import { useAuth } from '@/shared/hooks/auth';
import { useQuery } from '@/shared/hooks/useQuery';
import { useToast } from '@/shared/hooks/toast';
import {
  Actions,
  Avatar,
  Button,
  Card,
  Empty,
  Field,
  Filters,
  FormRow,
  Input,
  Modal,
  Note,
  PageHead,
  Segmented,
  Select,
  StatCard,
  StatGrid,
  Table,
  Td,
  Th,
  Tr,
  useConfirm,
} from '@/shared/ui';

export function PayrollPage() {
  const q = useQuery(() => api.getPayroll());
  const { members, roles, contents, clients } = useAll();
  const { can } = useAuth();
  const toast = useToast();
  const [month, setMonth] = useState(today().slice(0, 7));
  const [tab, setTab] = useState<'people' | 'rates'>('people');
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [openId, setOpenId] = useState('');
  const [adding, setAdding] = useState<Partial<Earning> | null>(null);
  const data = q.data;
  if (!data) return <PageHead title="Payroll" sub="Loading…" />;

  const roleOf = (roleId: string) => roles.find((r) => r.id === roleId)?.name ?? '';
  const profileOf = (id: string) => data.profiles.find((p) => p.memberId === id);
  const people = members
    .filter((m) => m.active || data.earnings.some((e) => e.memberId === m.id))
    .map((m) => ({ m, p: profileOf(m.id), t: personTotals(data, m.id, month) }));
  const shown = people
    .filter(
      ({ m, p }) =>
        (!type || (p?.type ?? 'none') === type) &&
        (!search || `${m.name} ${roleOf(m.roleId)}`.toLowerCase().includes(search.toLowerCase())),
    )
    .sort((a, b) => b.t.balance - a.t.balance || a.m.name.localeCompare(b.m.name));

  const monthLines = data.earnings.filter((e) => e.date.startsWith(month));
  const earned = sum(monthLines);
  const paidMonth = sum(data.payouts.filter((x) => x.date.startsWith(month)));
  const balances = people.map((x) => x.t.balance);
  const owe = balances.filter((b) => b > 0).reduce((s, b) => s + b, 0);
  const recover = -balances.filter((b) => b < 0).reduce((s, b) => s + b, 0);
  const salaryMissing = data.profiles.filter(
    (p) =>
      (p.type === 'monthly' || p.type === 'both') &&
      p.salary > 0 &&
      members.find((m) => m.id === p.memberId)?.active &&
      !data.earnings.some((e) => e.memberId === p.memberId && e.kind === 'salary' && e.date.startsWith(month)),
  );

  // Finished content work in the month by people paid per work, not yet added to pay.
  const todo = contents.flatMap((c) =>
    c.stages
      .filter((s) => s.status === DONE && (s.actualAt ?? '').startsWith(month))
      .flatMap((s) =>
        s.assigneeIds
          .filter((id) => {
            const p = profileOf(id);
            const paysFor = data.rates.some((r) => p?.rateIds.includes(r.id) && r.stages?.includes(s.key));
            return (p?.type === 'per-work' || p?.type === 'both') && paysFor;
          })
          .filter((id) => !data.earnings.some((e) => e.memberId === id && e.contentId === c.id && e.stageKey === s.key))
          .map((id) => ({ id: c.id + s.key + id, memberId: id, c, s })),
      ),
  );
  const monthName = new Date(`${month}-01T00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  return (
    <div>
      <PageHead title="Payroll" sub="How each person is paid, what they earned in the month and what is still owed.">
        <Input type="month" className="w-auto" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Month" />
        {can('payroll', 'create') && salaryMissing.length > 0 && (
          <Button
            variant="secondary"
            onClick={async () => {
              const n = await api.addMonthlySalaries(month);
              toast(`Added ${n} monthly salar${n === 1 ? 'y' : 'ies'} for ${monthName}`);
            }}
          >
            <CalendarPlus className="size-4" /> Add {salaryMissing.length} salaries
          </Button>
        )}
        {can('payroll', 'create') && (
          <Button onClick={() => setAdding({ date: today().startsWith(month) ? today() : `${month}-01` })}>
            <Plus className="size-4" /> Add pay
          </Button>
        )}
      </PageHead>

      <StatGrid>
        <StatCard
          icon="money"
          label={`Earned in ${monthName}`}
          value={money(earned)}
          hint={`${monthLines.filter((e) => e.kind === 'work').length} work items · ${monthLines.filter((e) => e.kind === 'salary').length} salaries`}
        />
        <StatCard icon="check" label={`Paid in ${monthName}`} value={money(paidMonth)} tone="success" />
        <StatCard
          icon="clock"
          label="Still to pay"
          value={money(owe)}
          tone={owe ? 'warning' : 'default'}
          hint={`${balances.filter((b) => b > 0).length} people, all months`}
        />
        <StatCard
          icon="alert"
          label="Advances to recover"
          value={money(recover)}
          tone={recover ? 'danger' : 'default'}
          hint="taken off their next pay"
        />
      </StatGrid>

      {todo.length > 0 && can('payroll', 'create') && (
        <Card>
          <div className="flex items-center gap-2">
            <h3 className="m-0">Finished work not added to pay</h3>
            <span className="rounded-full bg-warning/15 px-2 py-0.5 text-xs font-semibold text-warning">{todo.length}</span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Stages completed in {monthName} by people paid per work. Add each one with the right rate.
          </p>
          <ul className="m-0 mt-3 max-h-[260px] list-none divide-y divide-border overflow-auto rounded-xl border border-border p-0">
            {todo.map(({ id, memberId, c, s }) => {
              const m = members.find((x) => x.id === memberId);
              const rate = data.rates.find((r) => profileOf(memberId)?.rateIds.includes(r.id) && r.stages?.includes(s.key));
              return (
                <li key={id} className="flex items-center gap-3 px-3 py-2 text-sm">
                  <Avatar name={m?.name ?? ''} sm />
                  <span className="min-w-0 flex-1">
                    <b>{m?.name}</b> · {s.name}
                    <span className="block truncate text-xs text-muted-foreground">
                      {c.name} · {clients.find((x) => x.id === c.clientId)?.businessName} · done {fmtDate(s.actualAt)}
                    </span>
                  </span>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      setAdding({
                        memberId,
                        kind: 'work',
                        rateId: rate?.id,
                        rate: rate?.min ?? 0,
                        qty: 1,
                        date: (s.actualAt ?? '').slice(0, 10),
                        clientId: c.clientId,
                        planId: c.planId,
                        contentId: c.id,
                        stageKey: s.key,
                        note: c.name,
                      })
                    }
                  >
                    <Plus className="size-4" /> Add
                  </Button>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <Card>
        <Filters className="items-center">
          <Segmented
            value={tab}
            onChange={setTab}
            options={[
              ['people', 'People'],
              ['rates', 'Rate card'],
            ]}
          />
          {tab === 'people' && (
            <>
              <div className="relative !min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="w-full pl-9"
                  placeholder="Search name or role"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <Select value={type} onChange={(e) => setType(e.target.value)}>
                <option value="">All pay types</option>
                {(Object.keys(PAY_TYPE_LABEL) as PayType[]).map((k) => (
                  <option key={k} value={k}>
                    {PAY_TYPE_LABEL[k]}
                  </option>
                ))}
              </Select>
            </>
          )}
        </Filters>

        {tab === 'rates' ? (
          <RateCard rates={data.rates} />
        ) : shown.length === 0 ? (
          <Empty>No one matches.</Empty>
        ) : (
          <div className="overflow-auto">
            <Table>
              <thead>
                <Tr>
                  <Th>Person</Th>
                  <Th>Paid as</Th>
                  <Th className="text-right">Work items</Th>
                  <Th className="text-right">Earned</Th>
                  <Th className="text-right">Paid</Th>
                  <Th className="text-right">Balance (all months)</Th>
                </Tr>
              </thead>
              <tbody>
                {shown.map(({ m, p, t }) => (
                  <Tr key={m.id} className="cursor-pointer hover:[&>td]:bg-muted" onClick={() => setOpenId(m.id)}>
                    <Td>
                      <span className="flex items-center gap-2.5">
                        <Avatar name={m.name} sm />
                        <span>
                          <b className="block">{m.name}</b>
                          <span className="text-xs text-muted-foreground">{roleOf(m.roleId)}</span>
                        </span>
                      </span>
                    </Td>
                    <Td>
                      <span className="block text-sm">{PAY_TYPE_LABEL[p?.type ?? 'none']}</span>
                      <span className="text-xs text-muted-foreground">
                        {p?.salary ? `${money(p.salary)}/month` : ''}
                        {p?.salary && p.rateIds.length ? ' + ' : ''}
                        {p?.rateIds.length
                          ? data.rates
                              .filter((r) => p.rateIds.includes(r.id))
                              .map((r) => r.name)
                              .slice(0, 2)
                              .join(', ') + (p.rateIds.length > 2 ? ` +${p.rateIds.length - 2}` : '')
                          : ''}
                      </span>
                    </Td>
                    <Td className="text-right">{t.work || '—'}</Td>
                    <Td className="text-right font-semibold">{t.earned ? money(t.earned) : '—'}</Td>
                    <Td className="text-right">{t.paid ? money(t.paid) : '—'}</Td>
                    <Td className="text-right whitespace-nowrap">
                      {t.balance === 0 ? (
                        <span className="text-success">Settled</span>
                      ) : t.balance > 0 ? (
                        <b className="text-warning">{money(t.balance)} to pay</b>
                      ) : (
                        <b className="text-danger">{money(-t.balance)} advance</b>
                      )}
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </div>
        )}
      </Card>

      {openId && <PersonPay key={openId} data={data} memberId={openId} month={month} onClose={() => setOpenId('')} />}
      {adding && <EarningForm data={data} defaults={adding} onClose={() => setAdding(null)} />}
    </div>
  );
}

/** The rate card: what each kind of work pays. */
function RateCard({ rates }: { rates: PayRate[] }) {
  const { can } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [edit, setEdit] = useState<Partial<PayRate> | null>(null);
  const groups = [...new Set(rates.map((r) => r.group))];
  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <p className="m-0 text-sm text-muted-foreground">What each kind of work pays. A range lets you pick the amount for each job.</p>
        {can('payroll', 'edit') && (
          <Button size="sm" onClick={() => setEdit({ unit: 'video' })}>
            <Plus className="size-4" /> Add rate
          </Button>
        )}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {groups.map((g) => (
          <div key={g} className="rounded-xl bg-muted/70 p-3.5">
            <b className="text-sm">{g}</b>
            <ul className="m-0 mt-2 grid list-none gap-1.5 p-0">
              {rates
                .filter((r) => r.group === g)
                .map((r) => (
                  <li key={r.id} className="flex items-center gap-3 rounded-lg bg-card px-3 py-2">
                    <span className="min-w-0 flex-1 text-sm font-medium">{r.name}</span>
                    <span className="text-sm font-semibold">{rateText(r)}</span>
                    <span className="w-20 text-xs text-muted-foreground">{UNIT_LABEL[r.unit]}</span>
                    {can('payroll', 'edit') && (
                      <button
                        aria-label={`Edit ${r.name}`}
                        className="text-muted-foreground hover:text-foreground"
                        onClick={() => setEdit(r)}
                      >
                        <Pencil className="size-4" />
                      </button>
                    )}
                    {can('payroll', 'delete') && (
                      <button
                        aria-label={`Delete ${r.name}`}
                        className="text-muted-foreground hover:text-danger"
                        onClick={() =>
                          confirm.ask(`Delete the rate "${g} · ${r.name}"? Pay already added stays.`, async () => {
                            await api.deletePayRate(r.id);
                            toast('Rate deleted');
                          })
                        }
                      >
                        <Trash2 className="size-4" />
                      </button>
                    )}
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
      {edit && <RateForm r={edit} groups={groups} onClose={() => setEdit(null)} />}
      {confirm.node}
    </div>
  );
}

function RateForm({ r, groups, onClose }: { r: Partial<PayRate>; groups: string[]; onClose: () => void }) {
  const toast = useToast();
  const [f, setF] = useState(r);
  const [err, setErr] = useState('');
  return (
    <Modal title={r.id ? 'Edit rate' : 'Add rate'} onClose={onClose}>
      <Field label="Group">
        <Input
          list="rate-groups"
          value={f.group ?? ''}
          placeholder="e.g. Video editing & services"
          onChange={(e) => setF({ ...f, group: e.target.value })}
        />
        <datalist id="rate-groups">
          {groups.map((g) => (
            <option key={g} value={g} />
          ))}
        </datalist>
      </Field>
      <Field label="Work">
        <Input value={f.name ?? ''} placeholder="e.g. Basic" onChange={(e) => setF({ ...f, name: e.target.value })} />
      </Field>
      <FormRow>
        <Field label="Rate from (₹)">
          <Input type="number" min={0} value={f.min || ''} onChange={(e) => setF({ ...f, min: Number(e.target.value) })} />
        </Field>
        <Field label="Up to (₹, same for a fixed rate)">
          <Input type="number" min={0} value={f.max || ''} onChange={(e) => setF({ ...f, max: Number(e.target.value) })} />
        </Field>
        <Field label="Paid">
          <Select value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value as PayRate['unit'] })}>
            {(Object.keys(UNIT_LABEL) as PayRate['unit'][]).map((u) => (
              <option key={u} value={u}>
                {UNIT_LABEL[u]}
              </option>
            ))}
          </Select>
        </Field>
      </FormRow>
      {err && (
        <Note tone="danger" className="mt-3">
          {err}
        </Note>
      )}
      <Actions>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          onClick={async () => {
            try {
              await api.savePayRate({ ...f, name: f.name ?? '' });
              toast('Rate saved');
              onClose();
            } catch (e) {
              setErr((e as Error).message);
            }
          }}
        >
          Save rate
        </Button>
      </Actions>
    </Modal>
  );
}
