import { useState } from 'react';
import type { PayrollData, Payout } from '../types';
import { PAY_METHODS } from '../constants';
import { personTotals } from '../lib/payroll';
import { api } from '@/shared/api/index';
import { cn } from '@/shared/lib/cn';
import { today } from '@/shared/lib/dates';
import { money } from '@/shared/lib/format';
import { useAll } from '@/shared/hooks/useAll';
import { useToast } from '@/shared/hooks/toast';
import { Actions, Button, Field, FormRow, Input, Modal, Note, Select, Textarea } from '@/shared/ui';

/** Record money paid to a person: a normal payment against what they earned, or an advance. */
export function PayoutForm({ data, defaults, onClose }: { data: PayrollData; defaults?: Partial<Payout>; onClose: () => void }) {
  const { members, roles } = useAll();
  const toast = useToast();
  const owed = (id?: string) => (id ? personTotals(data, id).balance : 0);
  const [f, setF] = useState<Partial<Payout>>(() => ({
    kind: 'payment',
    date: today(),
    method: 'UPI',
    reference: '',
    memberId: '',
    ...defaults,
    amount: defaults?.amount ?? Math.max(0, owed(defaults?.memberId)),
  }));
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<Payout>) => setF({ ...f, ...p });
  const bal = owed(f.memberId);
  const after = bal - (Number(f.amount) || 0);
  const roleOf = (roleId: string) => roles.find((r) => r.id === roleId)?.name ?? '';

  const save = async () => {
    setBusy(true);
    setErr('');
    try {
      await api.savePayout({ ...f, memberId: f.memberId ?? '', amount: Number(f.amount) || 0 });
      toast(f.kind === 'advance' ? 'Advance recorded' : 'Payment recorded');
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={f.kind === 'advance' ? 'Give an advance' : 'Record a payment'} onClose={onClose}>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {(['payment', 'advance'] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => set({ kind: k, amount: k === 'payment' ? Math.max(0, bal) : f.amount })}
            className={cn(
              'rounded-xl border p-2.5 text-left',
              f.kind === k ? 'border-primary bg-primary/10' : 'border-border hover:bg-muted',
            )}
          >
            <b className="block text-sm">{k === 'payment' ? 'Payment' : 'Advance'}</b>
            <span className="text-xs text-muted-foreground">
              {k === 'payment' ? 'For work or salary they earned' : 'Paid before the work; taken off later pay'}
            </span>
          </button>
        ))}
      </div>
      <Field label="Person">
        <Select
          value={f.memberId}
          onChange={(e) => set({ memberId: e.target.value, amount: f.kind === 'payment' ? Math.max(0, owed(e.target.value)) : f.amount })}
        >
          <option value="">Choose…</option>
          {members
            .filter((m) => m.active)
            .map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} · {roleOf(m.roleId)}
              </option>
            ))}
        </Select>
      </Field>
      {f.memberId && (
        <div className="mt-2 flex justify-between rounded-lg bg-muted/70 px-3 py-2 text-sm">
          <span className="text-muted-foreground">{bal >= 0 ? 'We owe them now' : 'Advance still to recover'}</span>
          <b className={bal > 0 ? 'text-warning' : bal < 0 ? 'text-danger' : 'text-success'}>{money(Math.abs(bal))}</b>
        </div>
      )}
      <FormRow>
        <Field label="Amount (₹)">
          <Input type="number" min={1} value={f.amount || ''} onChange={(e) => set({ amount: Number(e.target.value) })} />
        </Field>
        <Field label="Date">
          <Input type="date" value={f.date} onChange={(e) => set({ date: e.target.value })} />
        </Field>
      </FormRow>
      <FormRow>
        <Field label="Paid by">
          <Select value={f.method} onChange={(e) => set({ method: e.target.value })}>
            {PAY_METHODS.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </Select>
        </Field>
        <Field label={f.method === 'Cash' ? 'Reference (optional)' : 'UTR / reference no.'}>
          <Input value={f.reference} onChange={(e) => set({ reference: e.target.value })} />
        </Field>
      </FormRow>
      <Field label="Note (optional)">
        <Textarea rows={2} value={f.note ?? ''} onChange={(e) => set({ note: e.target.value })} />
      </Field>
      {f.memberId && (f.amount ?? 0) > 0 && (
        <p className="mt-2 text-xs text-muted-foreground">
          After this:{' '}
          {after > 0 ? `we still owe ${money(after)}` : after < 0 ? `${money(-after)} advance to recover from later pay` : 'fully settled'}
        </p>
      )}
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
          {f.kind === 'advance' ? 'Give advance' : 'Record payment'}
        </Button>
      </Actions>
    </Modal>
  );
}
