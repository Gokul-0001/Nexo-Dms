import { useState } from 'react';
import { Check, Plus, Trash2, Wallet } from 'lucide-react';
import type { Earning, PayProfile, PayType, PayrollData } from '../types';
import { EARNING_LABEL, LINE_TONE, PAY_TYPE_LABEL, UNIT_LABEL, rateText } from '../constants';
import { personTotals } from '../lib/payroll';
import { api } from '@/shared/api/index';
import { cn } from '@/shared/lib/cn';
import { fmtDate, today } from '@/shared/lib/dates';
import { money } from '@/shared/lib/format';
import { useAll } from '@/shared/hooks/useAll';
import { useAuth } from '@/shared/hooks/auth';
import { useToast } from '@/shared/hooks/toast';
import { Button, Field, Input, Modal, Note, useConfirm } from '@/shared/ui';
import { EarningForm } from './EarningForm';
import { PayoutForm } from './PayoutForm';

/** One person's pay: how they are paid, what they earned in the month, and payments made. */
export function PersonPay({ data, memberId, month, onClose }: { data: PayrollData; memberId: string; month: string; onClose: () => void }) {
  const { members, roles, clients } = useAll();
  const { can } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const m = members.find((x) => x.id === memberId);
  const saved = data.profiles.find((p) => p.memberId === memberId);
  const [p, setP] = useState<PayProfile>(saved ?? { memberId, type: 'per-work', salary: 0, rateIds: [] });
  const [err, setErr] = useState('');
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Earning | null>(null);
  const [paying, setPaying] = useState<'payment' | 'advance' | null>(null);
  const t = personTotals(data, memberId, month);
  const lines = data.earnings
    .filter((e) => e.memberId === memberId && e.date.startsWith(month))
    .sort((a, b) => b.date.localeCompare(a.date));
  const paid = data.payouts.filter((x) => x.memberId === memberId).sort((a, b) => b.date.localeCompare(a.date));
  const changed = JSON.stringify(saved) !== JSON.stringify(p);
  const mayEdit = can('payroll', 'edit');
  const groups = [...new Set(data.rates.map((r) => r.group))];
  const monthName = new Date(`${month}-01T00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  if (!m) return null;
  if (adding || editing)
    return (
      <EarningForm
        data={data}
        edit={editing ?? undefined}
        defaults={{ memberId, date: today().startsWith(month) ? today() : `${month}-01` }}
        onClose={() => {
          setAdding(false);
          setEditing(null);
        }}
      />
    );
  if (paying) return <PayoutForm data={data} defaults={{ memberId, kind: paying }} onClose={() => setPaying(null)} />;

  const saveSetup = async () => {
    setErr('');
    try {
      await api.savePayProfile(p);
      toast('Pay setup saved');
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  return (
    <Modal title={m.name} sub={roles.find((r) => r.id === m.roleId)?.name} onClose={onClose} wide>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Box label={`Earned in ${monthName}`} value={money(t.earned)} hint={`${t.work} work item${t.work === 1 ? '' : 's'}`} />
        <Box label={`Paid in ${monthName}`} value={money(t.paid)} hint={t.advances ? `incl. ${money(t.advances)} advance` : undefined} />
        <Box
          label={t.balance >= 0 ? 'We owe now' : 'Advance to recover'}
          value={money(Math.abs(t.balance))}
          tone={t.balance > 0 ? 'text-warning' : t.balance < 0 ? 'text-danger' : 'text-success'}
          hint={t.lastPaid ? `Last paid ${fmtDate(t.lastPaid)}` : 'Not paid yet'}
        />
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {can('payroll', 'create') && (
          <Button onClick={() => setAdding(true)}>
            <Plus className="size-4" /> Add pay
          </Button>
        )}
        {can('payments', 'create') && (
          <>
            <Button variant="success" onClick={() => setPaying('payment')}>
              <Wallet className="size-4" /> Pay {t.balance > 0 ? money(t.balance) : ''}
            </Button>
            <Button variant="secondary" onClick={() => setPaying('advance')}>
              Give advance
            </Button>
          </>
        )}
      </div>

      {/* Pay setup */}
      <div className="mt-5 rounded-xl border border-border p-4">
        <div className="flex items-center justify-between">
          <b className="text-sm">How {m.name} is paid</b>
          {mayEdit && changed && (
            <Button size="sm" onClick={saveSetup}>
              Save setup
            </Button>
          )}
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(['per-work', 'monthly', 'both', 'none'] as PayType[]).map((k) => (
            <button
              key={k}
              type="button"
              disabled={!mayEdit}
              onClick={() => setP({ ...p, type: k })}
              className={cn(
                'h-9 rounded-lg border text-xs font-semibold disabled:cursor-default',
                p.type === k ? 'border-primary bg-primary/12 text-primary' : 'border-border text-muted-foreground hover:bg-muted',
              )}
            >
              {PAY_TYPE_LABEL[k]}
            </button>
          ))}
        </div>
        {(p.type === 'monthly' || p.type === 'both') && (
          <Field label="Monthly salary (₹)">
            <Input
              type="number"
              min={0}
              disabled={!mayEdit}
              value={p.salary || ''}
              onChange={(e) => setP({ ...p, salary: Number(e.target.value) })}
            />
          </Field>
        )}
        {(p.type === 'per-work' || p.type === 'both') && (
          <div className="mt-3">
            <div className="text-xs font-semibold text-muted-foreground">Paid by these rates</div>
            <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
              {groups.flatMap((g) =>
                data.rates
                  .filter((r) => r.group === g)
                  .map((r) => {
                    const on = p.rateIds.includes(r.id);
                    return (
                      <button
                        key={r.id}
                        type="button"
                        disabled={!mayEdit}
                        onClick={() => setP({ ...p, rateIds: on ? p.rateIds.filter((x) => x !== r.id) : [...p.rateIds, r.id] })}
                        className={cn(
                          'flex items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left disabled:cursor-default',
                          on ? 'border-primary bg-primary/8' : 'border-border hover:bg-muted',
                        )}
                      >
                        <span
                          className={cn(
                            'grid size-4.5 shrink-0 place-items-center rounded border',
                            on ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/50',
                          )}
                        >
                          {on && <Check className="size-3" strokeWidth={3} />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">
                            {r.group} · {r.name}
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            {rateText(r)} {UNIT_LABEL[r.unit]}
                          </span>
                        </span>
                      </button>
                    );
                  }),
              )}
            </div>
          </div>
        )}
        {err && (
          <Note tone="danger" className="mt-3">
            {err}
          </Note>
        )}
      </div>

      {/* This month's lines */}
      <div className="mt-5 text-xs font-semibold tracking-wider text-muted-foreground uppercase">Pay in {monthName}</div>
      {lines.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">Nothing added for this month yet.</p>
      ) : (
        <ul className="m-0 mt-2 list-none divide-y divide-border rounded-xl border border-border p-0">
          {lines.map((e) => (
            <li key={e.id} className="flex items-center gap-3 px-3 py-2 text-sm">
              <span className="w-16 shrink-0 text-xs text-muted-foreground">{fmtDate(e.date).slice(0, 6)}</span>
              <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', LINE_TONE[e.kind])}>{EARNING_LABEL[e.kind]}</span>
              <button className="min-w-0 flex-1 truncate text-left hover:underline" disabled={!mayEdit} onClick={() => setEditing(e)}>
                {e.label}
                {e.qty > 1 ? ` × ${e.qty}` : ''}
                <span className="text-muted-foreground">
                  {e.clientId ? ` · ${clients.find((c) => c.id === e.clientId)?.businessName}` : ''}
                  {e.note ? ` · ${e.note}` : ''}
                </span>
              </button>
              <b className={e.amount < 0 ? 'text-danger' : ''}>
                {e.amount < 0 ? '−' : ''}
                {money(Math.abs(e.amount))}
              </b>
              {can('payroll', 'delete') && (
                <button
                  aria-label="Delete pay line"
                  className="text-muted-foreground hover:text-danger"
                  onClick={() =>
                    confirm.ask(`Delete "${e.label}" (${money(e.amount)})?`, async () => {
                      await api.deleteEarning(e.id);
                      toast('Pay line deleted');
                    })
                  }
                >
                  <Trash2 className="size-4" />
                </button>
              )}
            </li>
          ))}
          <li className="flex justify-between bg-muted/60 px-3 py-2 text-sm font-semibold">
            <span>Total for the month</span>
            <span>{money(t.earned)}</span>
          </li>
        </ul>
      )}

      {/* Payments */}
      <div className="mt-5 text-xs font-semibold tracking-wider text-muted-foreground uppercase">Payments made</div>
      {paid.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">No payments yet.</p>
      ) : (
        <ul className="m-0 mt-2 max-h-56 list-none divide-y divide-border overflow-auto rounded-xl border border-border p-0">
          {paid.map((x) => (
            <li key={x.id} className="flex items-center gap-3 px-3 py-2 text-sm">
              <span className="w-16 shrink-0 text-xs text-muted-foreground">{fmtDate(x.date).slice(0, 6)}</span>
              <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', LINE_TONE[x.kind])}>
                {x.kind === 'advance' ? 'Advance' : 'Paid'}
              </span>
              <span className="min-w-0 flex-1 truncate text-muted-foreground">
                {x.method}
                {x.reference ? ` · ${x.reference}` : ''}
                {x.note ? ` · ${x.note}` : ''}
              </span>
              <b>{money(x.amount)}</b>
            </li>
          ))}
        </ul>
      )}
      {confirm.node}
    </Modal>
  );
}

function Box({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: string }) {
  return (
    <div className="rounded-xl bg-muted/70 p-3.5">
      <div className="text-xs text-muted-foreground">{label}</div>
      <b className={cn('mt-0.5 block text-xl', tone)}>{value}</b>
      {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}
