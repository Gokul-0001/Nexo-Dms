import { useState } from 'react';
import type { Earning, EarningKind, PayrollData } from '../types';
import { EARNING_LABEL, UNIT_LABEL, rateText } from '../constants';
import { api } from '@/shared/api/index';
import { cn } from '@/shared/lib/cn';
import { today } from '@/shared/lib/dates';
import { money } from '@/shared/lib/format';
import { useAll } from '@/shared/hooks/useAll';
import { useToast } from '@/shared/hooks/toast';
import { Actions, Button, Field, FormRow, Input, Modal, Note, Select, Textarea } from '@/shared/ui';

const KINDS: EarningKind[] = ['work', 'salary', 'allowance', 'bonus', 'deduction'];
const LABEL_HINT: Record<EarningKind, string> = {
  work: '',
  salary: 'Monthly salary',
  allowance: 'e.g. Travel allowance, Food allowance',
  bonus: 'e.g. Festive bonus',
  deduction: 'e.g. Damaged equipment, Leave',
};

/** Add (or edit) one pay line for a person: work from the rate card, salary, allowance, bonus or a deduction. */
export function EarningForm({
  data,
  edit,
  defaults,
  onClose,
}: {
  data: PayrollData;
  edit?: Earning;
  defaults?: Partial<Earning>;
  onClose: () => void;
}) {
  const { members, clients, plans, roles } = useAll();
  const toast = useToast();
  const [f, setF] = useState<Partial<Earning>>(edit ?? { kind: 'work', date: today(), qty: 1, rate: 0, memberId: '', ...defaults });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<Earning>) => setF({ ...f, ...p });
  const profile = data.profiles.find((p) => p.memberId === f.memberId);
  const theirs = data.rates.filter((r) => profile?.rateIds.includes(r.id));
  const others = data.rates.filter((r) => !profile?.rateIds.includes(r.id));
  const rate = data.rates.find((r) => r.id === f.rateId);
  const total = (Number(f.qty) || 0) * (Number(f.rate) || 0);
  const clientPlans = plans.filter((p) => p.clientId === f.clientId);
  const roleOf = (roleId: string) => roles.find((r) => r.id === roleId)?.name ?? '';

  const pickRate = (id: string) => {
    const r = data.rates.find((x) => x.id === id);
    set({ rateId: id, rate: r ? r.min : 0 });
  };
  const pickPerson = (id: string) => {
    const p = data.profiles.find((x) => x.memberId === id);
    const first = data.rates.find((r) => p?.rateIds.includes(r.id));
    if (f.kind === 'work' && first && !edit) set({ memberId: id, rateId: first.id, rate: first.min });
    else if (f.kind === 'salary') set({ memberId: id, rate: p?.salary || 0, label: 'Monthly salary' });
    else set({ memberId: id });
  };

  const save = async () => {
    setBusy(true);
    setErr('');
    try {
      await api.saveEarning({ ...f, memberId: f.memberId ?? '' });
      toast(edit ? 'Pay line saved' : 'Pay added');
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={edit ? 'Edit pay line' : 'Add pay'} sub="Work done, salary, allowance, bonus or a deduction." onClose={onClose} wide>
      <FormRow>
        <Field label="Person">
          <Select value={f.memberId} onChange={(e) => pickPerson(e.target.value)}>
            <option value="">Choose…</option>
            {members
              .filter((m) => m.active || m.id === f.memberId)
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} · {roleOf(m.roleId)}
                </option>
              ))}
          </Select>
        </Field>
        <Field label="Date">
          <Input type="date" value={f.date} onChange={(e) => set({ date: e.target.value })} />
        </Field>
      </FormRow>

      <div className="mt-3 text-xs font-semibold text-muted-foreground">Type</div>
      <div className="mt-1.5 grid grid-cols-5 gap-1.5">
        {KINDS.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() =>
              set({
                kind: k,
                label: k === 'salary' ? 'Monthly salary' : k === 'work' ? undefined : '',
                rate: k === 'salary' ? profile?.salary || 0 : k === 'work' ? (rate?.min ?? 0) : 0,
                qty: 1,
              })
            }
            className={cn(
              'h-9 rounded-lg border text-xs font-semibold',
              f.kind === k
                ? k === 'deduction'
                  ? 'border-danger bg-danger/12 text-danger'
                  : 'border-primary bg-primary/12 text-primary'
                : 'border-border text-muted-foreground hover:bg-muted',
            )}
          >
            {EARNING_LABEL[k]}
          </button>
        ))}
      </div>

      {f.kind === 'work' ? (
        <>
          <Field label="Work (from the rate card)">
            <Select value={f.rateId ?? ''} onChange={(e) => pickRate(e.target.value)}>
              <option value="">Choose the work…</option>
              {theirs.length > 0 && (
                <optgroup label="This person's rates">
                  {theirs.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.group} · {r.name} · {rateText(r)} {UNIT_LABEL[r.unit]}
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label={theirs.length ? 'Other rates' : 'Rate card'}>
                {others.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.group} · {r.name} · {rateText(r)} {UNIT_LABEL[r.unit]}
                  </option>
                ))}
              </optgroup>
            </Select>
          </Field>
          <FormRow>
            <Field label={`How many ${rate ? `(${UNIT_LABEL[rate.unit].replace('per ', '')}s)` : ''}`}>
              <Input type="number" min={1} value={f.qty} onChange={(e) => set({ qty: Number(e.target.value) })} />
            </Field>
            <Field label={rate && rate.min !== rate.max ? `Rate each (${rateText(rate)})` : 'Rate each'}>
              <Input
                type="number"
                min={rate?.min}
                max={rate?.max}
                value={f.rate || ''}
                disabled={!!rate && rate.min === rate.max}
                onChange={(e) => set({ rate: Number(e.target.value) })}
              />
            </Field>
          </FormRow>
        </>
      ) : (
        <FormRow>
          <Field label="What is it for">
            <Input value={f.label ?? ''} placeholder={LABEL_HINT[f.kind ?? 'allowance']} onChange={(e) => set({ label: e.target.value })} />
          </Field>
          <Field label="Amount (₹)">
            <Input type="number" min={1} value={f.rate || ''} onChange={(e) => set({ rate: Number(e.target.value), qty: 1 })} />
          </Field>
        </FormRow>
      )}

      <FormRow>
        <Field label="Client (optional, for project-wise cost)">
          <Select value={f.clientId ?? ''} onChange={(e) => set({ clientId: e.target.value, planId: '' })}>
            <option value="">Not for a client</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.businessName}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Plan (optional)">
          <Select value={f.planId ?? ''} disabled={!f.clientId} onChange={(e) => set({ planId: e.target.value })}>
            <option value="">Any plan</option>
            {clientPlans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.type} plan · {p.startDate}
              </option>
            ))}
          </Select>
        </Field>
      </FormRow>
      <Field label="Note (optional)">
        <Textarea rows={2} value={f.note ?? ''} onChange={(e) => set({ note: e.target.value })} />
      </Field>

      <div className="mt-4 flex items-center justify-between rounded-xl bg-muted/70 px-4 py-3">
        <span className="text-sm text-muted-foreground">
          {f.kind === 'deduction' ? 'Will be taken off their pay' : 'Will be added to their pay'}
          {f.kind === 'work' && f.qty && f.qty > 1 ? ` · ${f.qty} × ${money(f.rate ?? 0)}` : ''}
        </span>
        <b className={cn('text-lg', f.kind === 'deduction' ? 'text-danger' : 'text-success')}>
          {f.kind === 'deduction' ? '−' : '+'}
          {money(total)}
        </b>
      </div>

      {err && (
        <Note tone="danger" className="mt-3">
          {err}
        </Note>
      )}
      <Actions>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button disabled={busy} onClick={save}>
          {edit ? 'Save' : 'Add pay'}
        </Button>
      </Actions>
    </Modal>
  );
}
