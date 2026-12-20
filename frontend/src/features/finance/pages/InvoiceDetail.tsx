import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, ImageOff, ImageUp, Pencil, Download, Plus, Receipt, Trash2 } from 'lucide-react';
import type { Invoice, Payment } from '@/shared/types/index';
import { api } from '@/shared/api/index';
import { fmtDate, today } from '@/shared/lib/dates';
import { money } from '@/shared/lib/format';
import { invBalance, invPaid, invStatus } from '@/features/finance/lib/invoiceStatus';
import { planLabel } from '@/features/marketing/lib/plans';
import { compressImage, paidOf, serviceFee } from '@/features/marketing/lib/payments';
import type { MarketingPlan, PaymentKind } from '@/features/marketing/types';
import { useAll } from '@/shared/hooks/useAll';
import { useAuth } from '@/shared/hooks/auth';
import { useQuery } from '@/shared/hooks/useQuery';
import { useToast } from '@/shared/hooks/toast';
import { cn } from '@/shared/lib/cn';
import { downloadPdf } from '@/shared/lib/pdf';
import {
  Actions,
  Bar,
  Button,
  Card,
  Empty,
  Field,
  FormRow,
  Input,
  Modal,
  Note,
  Select,
  Table,
  Tag,
  Td,
  Th,
  Tr,
  useConfirm,
} from '@/shared/ui';
import { InvoiceForm } from './BillingPage';

const METHODS = ['UPI', 'Bank transfer', 'Cash', 'Cheque', 'Card'];

/** One invoice on its own page: the printable invoice, its payments, and (for a plan) the plan's expenses and profit. */
export function InvoiceDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { clients, plans, members } = useAll();
  const invs = useQuery(() => api.listInvoices());
  const exps = useQuery(() => api.listExpenses());
  const settings = useQuery(() => api.getSettings());
  const { can, role } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [paying, setPaying] = useState(false);
  const [editing, setEditing] = useState(false);
  const [viewing, setViewing] = useState<Payment | null>(null);
  const [removing, setRemoving] = useState<Payment | null>(null);
  const [saving, setSaving] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);

  const inv = invs.data?.find((x) => x.id === id);
  if (!invs.data) return null;
  if (!inv) return <Empty>Invoice not found.</Empty>;

  const client = clients.find((c) => c.id === inv.clientId);
  const plan = plans.find((p) => p.id === inv.planId);
  const co = settings.data;
  const paid = invPaid(inv);
  const balance = invBalance(inv);
  const status = invStatus(inv);
  const isPlan = inv.kind === 'plan';
  const isAdmin = role?.level === 'admin';
  const canPay = isAdmin || can('billing', 'edit');
  const name = (mid?: string) => members.find((m) => m.id === mid)?.name ?? '—';
  // Expenses for the same plan (plan invoice) or the same client and plan (extra invoice).
  const linked = (exps.data ?? []).filter((e) => (inv.planId ? e.planId === inv.planId : e.clientId === inv.clientId && !e.planId));
  const spent = linked.reduce((s, e) => s + e.amount, 0);
  const planReceived = inv.planId ? (invs.data ?? []).filter((x) => x.planId === inv.planId).reduce((s, x) => s + invPaid(x), 0) : paid;

  return (
    <div>
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => nav('/billing')} aria-label="Back to billing">
            <ArrowLeft className="size-4" />
          </Button>
          <div>
            <h1 className="m-0 flex items-center gap-2 text-xl">
              {inv.number} <Tag s={status} />
            </h1>
            <p className="m-0 text-sm text-muted-foreground">
              {client?.businessName} · {isPlan ? `Plan invoice${plan ? ` · ${planLabel(plan)}` : ''}` : 'Extra work'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {plan && (
            <Link to={`/marketing/plans/${plan.id}`}>
              <Button variant="secondary">
                <ExternalLink className="size-4" /> Open plan
              </Button>
            </Link>
          )}
          {!isPlan && can('billing', 'edit') && (
            <Button variant="secondary" onClick={() => setEditing(true)}>
              <Pencil className="size-4" /> Edit
            </Button>
          )}
          <Button
            variant="secondary"
            disabled={saving}
            onClick={async () => {
              if (!sheet.current) return;
              setSaving(true);
              try {
                await downloadPdf(sheet.current, `${inv.number} ${client?.businessName ?? ''}`.trim());
              } catch {
                toast('Could not make the PDF. Please try again.', true);
              } finally {
                setSaving(false);
              }
            }}
          >
            <Download className="size-4" /> {saving ? 'Preparing…' : 'Download PDF'}
          </Button>
          {canPay && balance > 0 && (
            <Button onClick={() => setPaying(true)}>
              <Plus className="size-4" /> Add payment
            </Button>
          )}
          {!isPlan && can('billing', 'delete') && (
            <Button
              variant="danger"
              size="icon"
              aria-label="Delete invoice"
              onClick={() =>
                confirm.ask(`Delete ${inv.number}?`, async () => {
                  try {
                    await api.deleteInvoice(inv.id);
                    toast('Invoice deleted');
                    nav('/billing');
                  } catch (e) {
                    toast((e as Error).message, true);
                  }
                })
              }
            >
              <Trash2 className="size-4" />
            </Button>
          )}
        </div>
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,760px)_320px]">
        {/* The invoice itself: this part prints. */}
        <div ref={sheet} className="w-full max-w-[760px]">
          <Card className="print-sheet !p-0">
            <div className="flex flex-wrap items-start justify-between gap-6 border-b border-border p-6 sm:p-8">
              <div>
                <div className="text-xl font-bold">{co?.companyName || 'NEXO'}</div>
                <div className="mt-1 max-w-xs text-sm whitespace-pre-line text-muted-foreground">
                  {[co?.address, co?.phone, co?.email].filter(Boolean).join('\n')}
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs font-semibold tracking-[0.2em] text-muted-foreground uppercase">Invoice</div>
                <div className="text-2xl font-bold">{inv.number}</div>
                <div className="mt-1">
                  <Tag s={status} />
                </div>
              </div>
            </div>

            <div className="grid gap-6 border-b border-border p-6 sm:grid-cols-2 sm:p-8">
              <div>
                <div className="mb-1.5 text-xs font-semibold tracking-wider text-muted-foreground uppercase">Bill to</div>
                <div className="font-semibold">{client?.businessName}</div>
                <div className="mt-0.5 text-sm whitespace-pre-line text-muted-foreground">
                  {[client?.contactName, client?.phone, client?.email, client?.address, client?.gst && `GSTIN ${client.gst}`]
                    .filter(Boolean)
                    .join('\n')}
                </div>
              </div>
              <dl className="grid grid-cols-[auto_1fr] content-start gap-x-6 gap-y-1.5 text-sm sm:justify-self-end">
                <dt className="text-muted-foreground">Invoice date</dt>
                <dd className="m-0 text-right font-medium">{fmtDate(inv.issueDate)}</dd>
                <dt className="text-muted-foreground">Due date</dt>
                <dd className={cn('m-0 text-right font-medium', status === 'Overdue' && 'text-danger')}>{fmtDate(inv.dueDate)}</dd>
                <dt className="text-muted-foreground">Client ID</dt>
                <dd className="m-0 text-right font-mono">{client?.code}</dd>
                {plan && (
                  <>
                    <dt className="text-muted-foreground">Plan</dt>
                    <dd className="m-0 text-right">{planLabel(plan)}</dd>
                  </>
                )}
              </dl>
            </div>

            <div className="p-6 sm:p-8">
              <Table>
                <thead>
                  <Tr>
                    <Th className="w-10">#</Th>
                    <Th>Description</Th>
                    <Th className="text-right">Amount</Th>
                  </Tr>
                </thead>
                <tbody>
                  {(inv.lines ?? []).map((l, i) => (
                    <Tr key={i}>
                      <Td className="text-muted-foreground">{i + 1}</Td>
                      <Td>{l.label}</Td>
                      <Td className="text-right font-medium">{money(l.amount)}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
              {/* Client-facing totals: a settled invoice just says it is paid; otherwise what is left to pay. */}
              <div className="mt-4 ml-auto grid w-full max-w-xs gap-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total</span>
                  <b>{money(inv.amount)}</b>
                </div>
                {balance <= 0 ? (
                  <div className="mt-1 flex items-center justify-between rounded-lg bg-success/10 px-3 py-2 text-success">
                    <span className="font-semibold">Total paid</span>
                    <b className="text-lg">{money(paid)}</b>
                  </div>
                ) : (
                  <>
                    {paid > 0 && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Paid so far</span>
                        <span>{money(paid)}</span>
                      </div>
                    )}
                    <div className="mt-1 flex items-center justify-between rounded-lg bg-muted px-3 py-2">
                      <span className="font-semibold">Amount due</span>
                      <b className={cn('text-lg', status === 'Overdue' && 'text-danger')}>{money(balance)}</b>
                    </div>
                  </>
                )}
              </div>
              {inv.note && <p className="mt-6 text-sm text-muted-foreground">{inv.note}</p>}
              <p className="mt-8 mb-0 border-t border-border pt-5 text-center font-semibold">Thank you</p>
            </div>
          </Card>
        </div>

        {/* Summary and money in vs money out. */}
        <div className="no-print grid gap-4">
          <Card>
            <div className="text-xs text-muted-foreground">Received</div>
            <div className="mt-0.5 flex items-baseline justify-between">
              <b className="text-2xl">{money(paid)}</b>
              <span className="text-sm text-muted-foreground">of {money(inv.amount)}</span>
            </div>
            <Bar done={paid} total={inv.amount} cls={balance <= 0 ? 'g' : ''} />
            <div className="mt-3 flex justify-between text-sm">
              <span className="text-muted-foreground">Balance due</span>
              <b className={status === 'Overdue' ? 'text-danger' : ''}>{money(balance)}</b>
            </div>
            <div className="mt-1 flex justify-between text-sm">
              <span className="text-muted-foreground">Due date</span>
              <span>{fmtDate(inv.dueDate)}</span>
            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <h3 className="m-0 flex items-center gap-2">
                <Receipt className="size-4 text-muted-foreground" /> Expenses
              </h3>
              <Link to="/expenses" className="text-xs text-primary">
                All expenses
              </Link>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {inv.planId ? 'Costs added to this plan in Expenses.' : 'Costs for this client not tied to a plan.'}
            </p>
            {linked.length === 0 ? (
              <p className="py-3 text-sm text-muted-foreground">No expenses linked yet.</p>
            ) : (
              <ul className="mt-2 grid gap-1.5">
                {linked.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-2 text-sm">
                    <span className="min-w-0">
                      <span className="block truncate">{e.description || e.category}</span>
                      <span className="text-xs text-muted-foreground">
                        {e.category} · {fmtDate(e.date)}
                      </span>
                    </span>
                    <span className="shrink-0">{money(e.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-3 grid gap-1 border-t border-border pt-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">{inv.planId ? 'Received on this plan' : 'Received'}</span>
                <span>{money(planReceived)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Expenses</span>
                <span>− {money(spent)}</span>
              </div>
              <div className="flex justify-between font-semibold">
                <span>Profit</span>
                <span className={planReceived - spent >= 0 ? 'text-success' : 'text-danger'}>{money(planReceived - spent)}</span>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {inv.payments.length > 0 && (
        <Card className="no-print mt-4">
          <div className="mb-1 flex items-center justify-between">
            <h3 className="m-0">Payments received</h3>
            <span className="text-sm text-muted-foreground">
              {inv.payments.length} payment{inv.payments.length === 1 ? '' : 's'} · {money(paid)}
            </span>
          </div>
          <p className="mt-0 mb-3 text-xs text-muted-foreground">
            For the team only. This list and the screenshots are not on the invoice sent to the client.
          </p>
          <Table>
            <thead>
              <Tr>
                <Th>Date</Th>
                {isPlan && <Th>For</Th>}
                <Th>Method</Th>
                <Th>Reference</Th>
                <Th className="no-print">Screenshot</Th>
                <Th className="text-right">Amount</Th>
              </Tr>
            </thead>
            <tbody>
              {[...inv.payments]
                .sort((a, b) => a.date.localeCompare(b.date))
                .map((p) => (
                  <Tr key={p.id}>
                    <Td>{fmtDate(p.date)}</Td>
                    {isPlan && <Td>{p.label}</Td>}
                    <Td>{p.method}</Td>
                    <Td className="text-muted-foreground">{p.reference || '—'}</Td>
                    <Td className="no-print">
                      {p.proof ? (
                        <button onClick={() => setViewing(p)} className="block" title="View screenshot">
                          <img src={p.proof} alt="" className="size-9 rounded-md border border-border object-cover" />
                        </button>
                      ) : (
                        <span
                          className="flex items-center gap-1 text-xs text-muted-foreground"
                          title="Recorded before screenshots were required"
                        >
                          <ImageOff className="size-4" /> None
                        </span>
                      )}
                    </Td>
                    <Td className="text-right font-medium">
                      {money(p.amount)}
                      {isAdmin && (
                        <button
                          className="no-print ml-2 align-middle text-muted-foreground hover:text-danger"
                          onClick={() => setRemoving(p)}
                          aria-label="Remove payment"
                        >
                          <Trash2 className="inline size-3.5" />
                        </button>
                      )}
                    </Td>
                  </Tr>
                ))}
            </tbody>
          </Table>
        </Card>
      )}
      {paying && <AddPaymentModal inv={inv} plan={plan} onClose={() => setPaying(false)} />}
      {editing && <InvoiceForm edit={inv} onClose={() => setEditing(false)} />}
      {viewing && (
        <Modal
          title={`${money(viewing.amount)} · ${fmtDate(viewing.date)}`}
          sub={`${viewing.method} · recorded by ${name(viewing.by)}`}
          onClose={() => setViewing(null)}
          wide
        >
          <img src={viewing.proof} alt="Payment screenshot" className="mx-auto mt-4 max-h-[70vh] rounded-lg" />
          {viewing.note && <p className="mt-3 text-sm text-muted-foreground">{viewing.note}</p>}
        </Modal>
      )}
      {removing && <RemovePaymentModal inv={inv} p={removing} onClose={() => setRemoving(null)} />}
      {confirm.node}
    </div>
  );
}

/** Add a payment to an extra invoice: amount, method, reference and the screenshot (required). */
function AddPaymentModal({ inv, plan, onClose }: { inv: Invoice; plan?: MarketingPlan; onClose: () => void }) {
  const toast = useToast();
  const due = invBalance(inv);
  // Plan invoices: what the payment is for, and how much is still due for that part.
  const left = (k: PaymentKind) =>
    !plan
      ? 0
      : k === 'ads'
        ? Math.max(0, (plan.adsAmount || 0) - paidOf(plan, 'ads'))
        : k === 'advance'
          ? serviceFee(plan).due
          : serviceFee(plan).due;
  const hasAdvance = !!plan?.payments.some((x) => x.kind === 'advance');
  const parts: [PaymentKind, string][] = plan
    ? [
        ...(!hasAdvance ? [['advance', 'Advance (service fee)'] as [PaymentKind, string]] : []),
        ...(hasAdvance && serviceFee(plan).due > 0 ? [['balance', 'Remaining service fee'] as [PaymentKind, string]] : []),
        ...((plan.adsAmount || 0) > 0 ? [['ads', 'Meta Ads budget'] as [PaymentKind, string]] : []),
      ]
    : [];
  const [kind, setKind] = useState<PaymentKind>(parts[0]?.[0] ?? 'balance');
  const [f, setF] = useState({
    amount: plan ? left(parts[0]?.[0] ?? 'balance') : due,
    date: today(),
    method: 'UPI',
    reference: '',
    note: '',
    proof: '',
    proofName: '',
  });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const pick = async (file?: File) => {
    if (!file) return;
    try {
      setF({ ...f, proof: await compressImage(file), proofName: file.name });
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const save = async () => {
    setBusy(true);
    try {
      if (plan)
        await api.recordPlanPayment(plan.id, {
          kind,
          amount: f.amount,
          method: f.method,
          reference: f.reference,
          proof: f.proof,
          proofName: f.proofName,
          note: f.note,
        });
      else await api.addPayment(inv.id, f);
      toast('Payment added');
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title="Add payment" sub={`${inv.number} · ${money(due)} left to pay`} onClose={onClose}>
      {plan && (
        <Field label="Payment for">
          <Select
            value={kind}
            onChange={(e) => {
              const k = e.target.value as PaymentKind;
              setKind(k);
              setF({ ...f, amount: left(k) });
            }}
          >
            {parts.map(([k, l]) => (
              <option key={k} value={k}>
                {l} · {money(left(k))} due
              </option>
            ))}
          </Select>
        </Field>
      )}
      <div className="mt-4 rounded-xl border border-border bg-muted p-4">
        <div className="text-xs text-muted-foreground">Amount received (₹)</div>
        <Input
          type="number"
          className="mt-1 h-12 text-2xl font-bold"
          value={f.amount || ''}
          onChange={(e) => setF({ ...f, amount: Number(e.target.value) })}
          autoFocus
        />
      </div>
      <FormRow>
        {!plan && (
          <Field label="Date received">
            <Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
          </Field>
        )}
        <Field label="Method">
          <Select value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })}>
            {METHODS.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </Select>
        </Field>
      </FormRow>
      <Field label="Reference / UTR (optional)">
        <Input value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} />
      </Field>
      <div className="mt-3">
        <div className="mb-1.5 text-sm font-medium">Payment screenshot (required)</div>
        <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-border p-3 hover:bg-muted">
          {f.proof ? (
            <img src={f.proof} alt="" className="size-14 rounded-md object-cover" />
          ) : (
            <span className="grid size-14 place-items-center rounded-md bg-muted text-muted-foreground">
              <ImageUp className="size-5" />
            </span>
          )}
          <span className="text-sm">
            {f.proof ? f.proofName : 'Upload the screenshot'}
            <span className="block text-xs text-muted-foreground">{f.proof ? 'Click to change' : 'PNG or JPG'}</span>
          </span>
          <input type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
        </label>
      </div>
      <Field label="Note (optional)">
        <Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
      </Field>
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
          Save payment
        </Button>
      </Actions>
    </Modal>
  );
}

function RemovePaymentModal({ inv, p, onClose }: { inv: Invoice; p: Payment; onClose: () => void }) {
  const remove = (reason: string) =>
    inv.kind === 'plan' && inv.planId ? api.removePlanPayment(inv.planId, p.id, reason) : api.removePayment(inv.id, p.id, reason);
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [err, setErr] = useState('');
  return (
    <Modal title="Remove payment" sub={`${inv.number} · ${money(p.amount)} on ${fmtDate(p.date)}`} onClose={onClose}>
      <Note tone="warning" className="mt-4 text-xs">
        Only for a payment recorded by mistake. The reason is kept in the Activity Log.
      </Note>
      <Field label="Reason (required)">
        <Input value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
      </Field>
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
          variant="danger"
          onClick={async () => {
            try {
              await remove(reason);
              toast('Payment removed');
              onClose();
            } catch (e) {
              setErr((e as Error).message);
            }
          }}
        >
          Remove
        </Button>
      </Actions>
    </Modal>
  );
}
