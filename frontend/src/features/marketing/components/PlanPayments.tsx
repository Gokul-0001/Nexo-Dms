import { useState } from 'react';
import { ImageOff, ImageUp, Lock, Plus, Trash2 } from 'lucide-react';
import type { Content, MarketingPlan, PaymentEntry, PaymentKind } from '@/features/marketing/types';
import type { Member } from '@/shared/types/index';
import { adsBalance, advanceEntry, compressImage, paidOf, serviceFee } from '@/features/marketing/lib/payments';
import { api } from '@/shared/api/index';
import { fmtDT, fmtDate, today } from '@/shared/lib/dates';
import { money } from '@/shared/lib/format';
import { useToast } from '@/shared/hooks/toast';
import { cn } from '@/shared/lib/cn';
import { Actions, Badge, Bar, Button, Card, Field, Input, Modal, Note, Select } from '@/shared/ui';

const METHODS = ['UPI', 'Bank transfer', 'Cash', 'Cheque', 'Card'];
const TITLE: Record<PaymentKind, string> = {
  advance: 'Add advance payment',
  balance: 'Add remaining fee payment',
  ads: 'Add ads budget payment',
};

type Props = { plan: MarketingPlan; contents: Content[]; members: Member[]; canPay: boolean; isAdmin: boolean };

/** Three cards: the advance of the service fee, the remaining service fee, and the ads budget. Every payment has its screenshot. */
export function PlanPayments({ plan, contents, members, canPay, isAdmin }: Props) {
  const toast = useToast();
  const [adding, setAdding] = useState<PaymentKind | null>(null);
  const [viewing, setViewing] = useState<PaymentEntry | null>(null);
  const [removing, setRemoving] = useState<PaymentEntry | null>(null);
  const [due, setDue] = useState<string | null>(null);
  const name = (id: string) => members.find((m) => m.id === id)?.name ?? '—';
  const adv = advanceEntry(plan);
  const fee = serviceFee(plan);
  const remaining = fee.fee - paidOf(plan, 'advance');
  const balPaid = paidOf(plan, 'balance');
  const ads = adsBalance(plan, contents);
  const list = (kind: PaymentKind) => (plan.payments ?? []).filter((x) => x.kind === kind).sort((a, b) => a.at.localeCompare(b.at));
  const overdue = fee.due > 0 && !!adv && !!plan.balanceDueDate && plan.balanceDueDate < today();

  // One slim line per payment: screenshot, amount, when and how. Who recorded it and any note sit in the tooltip.
  const row = (x: PaymentEntry) => (
    <li
      key={x.id}
      className="group flex items-center gap-3 py-2.5 first:pt-0 last:pb-0"
      title={`Recorded by ${name(x.by)}${x.note ? ` · ${x.note}` : ''}`}
    >
      {x.proof ? (
        <button
          onClick={() => setViewing(x)}
          className="size-10 shrink-0 overflow-hidden rounded-md border border-border bg-muted transition hover:ring-2 hover:ring-primary"
          title="View screenshot"
        >
          <img src={x.proof} alt="Payment screenshot" className="size-full object-cover object-top" />
        </button>
      ) : (
        <span
          className="grid size-10 shrink-0 place-items-center rounded-md border border-dashed border-border text-muted-foreground"
          title="No screenshot"
        >
          <ImageOff className="size-4" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="font-semibold">{money(x.amount)}</div>
        <div className="truncate text-xs text-muted-foreground">
          {fmtDT(x.at)} · {x.method}
          {x.reference && ` · ${x.reference}`}
        </div>
      </div>
      {isAdmin && (
        <button
          onClick={() => setRemoving(x)}
          className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground opacity-0 transition group-hover:opacity-100 hover:bg-danger/15 hover:text-danger focus:opacity-100"
          title="Remove (recorded by mistake)"
        >
          <Trash2 className="size-3.5" />
        </button>
      )}
    </li>
  );

  const box = 'flex flex-col rounded-xl border border-border bg-muted/70 p-4';
  const label = 'text-[11px] font-semibold tracking-wider text-muted-foreground uppercase';
  const listOf = (items: PaymentEntry[]) =>
    items.length > 0 && <ul className="mt-4 divide-y divide-border border-t border-border pt-3">{items.map(row)}</ul>;
  const addBtn = (kind: PaymentKind, text: string) => (
    <Button variant="secondary" size="sm" className="mt-auto w-full" onClick={() => setAdding(kind)}>
      <Plus className="size-4" />
      {text}
    </Button>
  );

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="m-0">Payments</h3>
        {!canPay && <span className="text-xs text-muted-foreground">View only · Admin or Finance records payments</span>}
      </div>
      {!adv && (
        <Note tone="warning" className="mt-3 flex items-center gap-2 text-xs">
          <Lock className="size-3.5 shrink-0" />
          The calendar and all stages are locked until the advance is recorded.
        </Note>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        {/* 1. Advance of the service fee */}
        <section className={box}>
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className={label}>Service fee</div>
              <div className="font-semibold">Advance</div>
            </div>
            {adv ? <Badge tone="success">Received</Badge> : <Badge tone="warning">Not received</Badge>}
          </div>
          <div className="mt-2 text-2xl font-bold">{adv ? money(adv.amount) : '—'}</div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            of {money(fee.fee)} service fee · usually {money(Math.round(fee.fee / 2))}
          </p>
          {adv && listOf([adv])}
          <div className="mt-4 flex flex-1 flex-col">{canPay && !adv && addBtn('advance', 'Add advance payment')}</div>
        </section>

        {/* 2. Remaining service fee */}
        <section className={box}>
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className={label}>Service fee</div>
              <div className="font-semibold">Remaining</div>
            </div>
            {!adv ? (
              <Badge>After advance</Badge>
            ) : fee.due === 0 ? (
              <Badge tone="success">Fully paid</Badge>
            ) : overdue ? (
              <Badge tone="danger">Overdue</Badge>
            ) : (
              <Badge tone="warning">{money(fee.due)} due</Badge>
            )}
          </div>
          <div className="mt-2 text-2xl font-bold">
            {money(balPaid)}
            <span className="ml-1 text-sm font-normal text-muted-foreground">of {money(Math.max(0, remaining))}</span>
          </div>
          <div className="mt-2">
            <Bar done={balPaid} total={Math.max(0, remaining)} cls={fee.due === 0 ? 'g' : ''} />
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              Due by <b className={cn('text-foreground', overdue && 'text-danger')}>{fmtDate(plan.balanceDueDate)}</b>
            </span>
            {canPay && fee.due > 0 && (
              <button className="font-medium text-primary hover:underline" onClick={() => setDue(plan.balanceDueDate)}>
                Change
              </button>
            )}
          </div>
          {listOf(list('balance'))}
          <div className="mt-4 flex flex-1 flex-col">{canPay && adv && fee.due > 0 && addBtn('balance', 'Add payment')}</div>
        </section>

        {/* 3. Ads budget */}
        <section className={box}>
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className={label}>Meta Ads</div>
              <div className="font-semibold">Ads budget</div>
            </div>
            {ads.paid === 0 ? (
              <Badge tone="warning">Not received</Badge>
            ) : ads.left > 0 ? (
              <Badge tone="success">{money(ads.left)} left</Badge>
            ) : (
              <Badge>All used</Badge>
            )}
          </div>
          <div className="mt-2 text-2xl font-bold">
            {money(ads.paid)}
            <span className="ml-1 text-sm font-normal text-muted-foreground">paid of {money(plan.adsAmount)} planned</span>
          </div>
          <div className="mt-2">
            <Bar done={ads.used} total={Math.max(ads.paid, 1)} />
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              Given to ads <b className="text-foreground">{money(ads.used)}</b>
            </span>
            <span>
              Left <b className={cn('text-foreground', ads.left < 0 && 'text-danger')}>{money(ads.left)}</b>
            </span>
          </div>
          {listOf(list('ads'))}
          <div className="mt-4 flex flex-1 flex-col">{canPay && addBtn('ads', 'Add ads payment')}</div>
        </section>
      </div>

      {adding && (
        <RecordPayment
          plan={plan}
          kind={adding}
          suggest={adding === 'balance' ? fee.due : adding === 'ads' ? Math.max(0, plan.adsAmount - ads.paid) : 0}
          max={adding === 'advance' ? fee.fee : adding === 'balance' ? fee.due : undefined}
          onClose={() => setAdding(null)}
        />
      )}

      {viewing && (
        <Modal
          title={`${money(viewing.amount)} · ${{ advance: 'Advance', balance: 'Remaining fee', ads: 'Ads budget' }[viewing.kind]}`}
          sub={`${fmtDT(viewing.at)} · ${viewing.method}${viewing.reference ? ' · ' + viewing.reference : ''} · recorded by ${name(viewing.by)}`}
          onClose={() => setViewing(null)}
        >
          <img src={viewing.proof} alt="Payment screenshot" className="mx-auto max-h-[70vh] rounded-lg border border-border" />
          <Actions>
            <a href={viewing.proof} download={viewing.proofName || 'payment-screenshot'}>
              <Button variant="secondary">Download</Button>
            </a>
            <Button onClick={() => setViewing(null)}>Close</Button>
          </Actions>
        </Modal>
      )}

      {removing && <RemovePayment plan={plan} x={removing} onClose={() => setRemoving(null)} />}

      {due !== null && (
        <Modal title="Remaining fee due date" onClose={() => setDue(null)}>
          <Field label="Due by">
            <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
          </Field>
          <Actions>
            <Button variant="secondary" onClick={() => setDue(null)}>
              Cancel
            </Button>
            <Button
              disabled={!due}
              onClick={async () => {
                try {
                  await api.setBalanceDueDate(plan.id, due);
                  toast('Due date updated');
                  setDue(null);
                } catch (e) {
                  toast((e as Error).message, true);
                }
              }}
            >
              Save
            </Button>
          </Actions>
        </Modal>
      )}
    </Card>
  );
}

function RecordPayment({
  plan,
  kind,
  suggest,
  max,
  onClose,
}: {
  plan: MarketingPlan;
  kind: PaymentKind;
  suggest: number;
  max?: number;
  onClose: () => void;
}) {
  const toast = useToast();
  const [amount, setAmount] = useState(suggest ? String(suggest) : '');
  const [method, setMethod] = useState('UPI');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [proof, setProof] = useState('');
  const [proofName, setProofName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const n = Number(amount) || 0;
  const tooMuch = max != null && n > max;

  const pick = async (f?: File) => {
    setErr('');
    if (!f) return;
    if (!f.type.startsWith('image/')) return setErr('Upload the screenshot as an image (JPG or PNG).');
    if (f.size > 10 * 1024 * 1024) return setErr('That image is too big. Use one under 10 MB.');
    try {
      setProof(await compressImage(f));
      setProofName(f.name);
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const save = async () => {
    if (n <= 0) return setErr('Enter the amount received.');
    if (tooMuch) return setErr(`This can't be more than ${money(max!)}.`);
    if (!proof) return setErr('Upload the payment screenshot.');
    setBusy(true);
    try {
      await api.recordPlanPayment(plan.id, { kind, amount: n, method, reference, note, proof, proofName });
      toast(kind === 'advance' ? 'Advance recorded. Work is unlocked.' : 'Payment recorded');
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  // Short facts for the top of the popup, so the amount box stays simple.
  const facts: [string, string][] =
    kind === 'advance'
      ? [
          ['Service fee', money(plan.totalCost)],
          ['Usually asked (50%)', money(Math.round(plan.totalCost / 2))],
        ]
      : kind === 'balance'
        ? [
            ['Service fee', money(plan.totalCost)],
            ['Still due', money(max ?? 0)],
          ]
        : [['Planned ads budget', money(plan.adsAmount)]];
  const sectionLabel = 'mb-2 block text-xs font-semibold text-muted-foreground';

  return (
    <Modal title={TITLE[kind]} sub="Date, time and your name are saved automatically." onClose={onClose}>
      <div className="mt-4 grid gap-6">
        <div className="flex flex-wrap gap-x-8 gap-y-2 rounded-xl bg-muted px-4 py-3">
          {facts.map(([l, v]) => (
            <div key={l}>
              <div className="text-xs text-muted-foreground">{l}</div>
              <div className="font-semibold">{v}</div>
            </div>
          ))}
        </div>

        <div>
          <label className={sectionLabel} htmlFor="pay-amount">
            Amount received
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-lg font-semibold text-muted-foreground">
              ₹
            </span>
            <Input
              id="pay-amount"
              type="number"
              min={1}
              autoFocus
              value={amount}
              className={cn('h-12 pl-9 text-lg font-semibold', tooMuch && 'border-danger')}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0"
            />
          </div>
          <p className={cn('mt-1.5 text-xs', tooMuch ? 'text-danger' : 'text-muted-foreground')}>
            {tooMuch
              ? `Can't be more than ${money(max!)}.`
              : kind === 'balance'
                ? 'The client can pay in parts. Enter what came in this time.'
                : 'Enter exactly what the client paid.'}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={sectionLabel} htmlFor="pay-method">
              Paid by
            </label>
            <Select id="pay-method" value={method} onChange={(e) => setMethod(e.target.value)}>
              {METHODS.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </Select>
          </div>
          <div>
            <label className={sectionLabel} htmlFor="pay-ref">
              Transaction ID <span className="font-normal">(optional)</span>
            </label>
            <Input id="pay-ref" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="UTR or reference" />
          </div>
        </div>

        <div>
          <span className={sectionLabel}>Payment screenshot</span>
          <label
            className={cn(
              'flex cursor-pointer items-center gap-4 rounded-xl border-2 border-dashed p-4 transition hover:border-primary hover:bg-muted/50',
              proof ? 'border-success/60' : 'border-border',
            )}
          >
            {proof ? (
              <img
                src={proof}
                alt="Screenshot preview"
                className="h-20 w-14 shrink-0 rounded-md border border-border object-cover object-top"
              />
            ) : (
              <span className="grid size-12 shrink-0 place-items-center rounded-full bg-muted">
                <ImageUp className="size-5 text-muted-foreground" />
              </span>
            )}
            <span className="min-w-0 text-sm">
              <b className="block">{proof ? 'Change screenshot' : 'Upload screenshot'}</b>
              <span className="block truncate text-xs text-muted-foreground">{proof ? proofName : 'JPG or PNG · required'}</span>
            </span>
            <input type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
          </label>
        </div>

        <div>
          <label className={sectionLabel} htmlFor="pay-note">
            Note <span className="font-normal">(optional)</span>
          </label>
          <Input id="pay-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Rest promised next week" />
        </div>

        {err && <Note tone="danger">{err}</Note>}
      </div>
      <Actions>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button disabled={busy} onClick={save}>
          Save payment
        </Button>
      </Actions>
    </Modal>
  );
}

function RemovePayment({ plan, x, onClose }: { plan: MarketingPlan; x: PaymentEntry; onClose: () => void }) {
  const toast = useToast();
  const [reason, setReason] = useState('');
  return (
    <Modal
      title={`Remove ${money(x.amount)} payment?`}
      sub="Only for a payment recorded by mistake. The reason is saved in the activity log."
      onClose={onClose}
    >
      <Field label="Reason">
        <Input autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Entered twice" />
      </Field>
      <Actions>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="danger"
          disabled={!reason.trim()}
          onClick={async () => {
            try {
              await api.removePlanPayment(plan.id, x.id, reason);
              toast('Payment removed');
              onClose();
            } catch (e) {
              toast((e as Error).message, true);
            }
          }}
        >
          Remove
        </Button>
      </Actions>
    </Modal>
  );
}
