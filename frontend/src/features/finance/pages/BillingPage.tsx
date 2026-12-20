import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Plus, Search, Trash2, X } from 'lucide-react';
import { Invoice, InvoiceLine } from '@/shared/types/index';
import { api } from '@/shared/api/index';
import { addDays, fmtDate, today } from '@/shared/lib/dates';
import { invBalance, invPaid, invStatus } from '@/features/finance/lib/invoiceStatus';
import { planLabel } from '@/features/marketing/lib/plans';
import { money } from '@/shared/lib/format';
import { useAll } from '@/shared/hooks/useAll';
import { useAuth } from '@/shared/hooks/auth';
import { useQuery } from '@/shared/hooks/useQuery';
import { useToast } from '@/shared/hooks/toast';
import {
  Actions,
  Badge,
  Bar,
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

/** Every invoice: one per marketing plan (made automatically) plus extra invoices for one-off work. */
export function BillingPage() {
  const { clients, plans } = useAll();
  const inv = useQuery(() => api.listInvoices());
  const { can } = useAuth();
  const nav = useNavigate();
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState('');
  const [cf, setCf] = useState('');
  const [kf, setKf] = useState('');
  const [sf, setSf] = useState('');
  const all = inv.data ?? [];
  const clientOf = (id: string) => clients.find((c) => c.id === id);
  const rows = all
    .filter((i) => {
      if (cf && i.clientId !== cf) return false;
      if (kf && (i.kind ?? 'extra') !== kf) return false;
      if (sf && invStatus(i) !== sf) return false;
      const text = `${i.number} ${clientOf(i.clientId)?.businessName ?? ''} ${clientOf(i.clientId)?.code ?? ''}`.toLowerCase();
      return !q || text.includes(q.toLowerCase());
    })
    .sort((a, b) => b.issueDate.localeCompare(a.issueDate) || b.number.localeCompare(a.number));
  const pg = usePagination(rows, [q, cf, kf, sf].join('|'));
  const total = all.reduce((s, i) => s + i.amount, 0);
  const paid = all.reduce((s, i) => s + invPaid(i), 0);
  const overdue = all.filter((i) => invStatus(i) === 'Overdue');
  const filtered = !!(q || cf || kf || sf);

  return (
    <div>
      <PageHead
        title="Billing"
        sub="Every plan has its own invoice. Payments recorded on a plan show here too. Click an invoice to open it."
      >
        {can('billing', 'create') && (
          <Button onClick={() => setAdding(true)}>
            <Plus className="size-4" /> Extra invoice
          </Button>
        )}
      </PageHead>
      <StatGrid>
        <StatCard label="Invoiced" icon="file" value={money(total)} hint={`${all.length} invoices`} />
        <StatCard label="Received" icon="money" tone="success" value={money(paid)} />
        <StatCard label="Outstanding" icon="clock" tone="warning" value={money(total - paid)} />
        <StatCard
          label="Overdue"
          icon="alert"
          tone={overdue.length ? 'danger' : 'default'}
          value={money(overdue.reduce((s, i) => s + invBalance(i), 0))}
          hint={`${overdue.length} invoice${overdue.length === 1 ? '' : 's'}`}
        />
      </StatGrid>

      <Card>
        <Filters className="items-center">
          <div className="relative !min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="w-full pl-8"
              placeholder="Search invoice no., client or client ID"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <Select className="!w-[170px]" value={cf} onChange={(e) => setCf(e.target.value)}>
            <option value="">All clients</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.businessName}
              </option>
            ))}
          </Select>
          <Select className="!w-[150px]" value={kf} onChange={(e) => setKf(e.target.value)}>
            <option value="">All types</option>
            <option value="plan">Plan invoices</option>
            <option value="extra">Extra invoices</option>
          </Select>
          <Select className="!w-[150px]" value={sf} onChange={(e) => setSf(e.target.value)}>
            <option value="">Any status</option>
            {['Unpaid', 'Partial', 'Paid', 'Overdue'].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
          {filtered && (
            <Button
              variant="ghost"
              size="sm"
              className="!min-w-0"
              onClick={() => {
                setQ('');
                setCf('');
                setKf('');
                setSf('');
              }}
            >
              <X className="size-4" /> Clear
            </Button>
          )}
        </Filters>
        {rows.length === 0 ? (
          <Empty>No invoices.</Empty>
        ) : (
          <>
            <div className="overflow-auto">
              <Table>
                <thead>
                  <Tr>
                    <Th>Invoice</Th>
                    <Th>Client</Th>
                    <Th>For</Th>
                    <Th className="text-right">Amount</Th>
                    <Th className="w-[190px]">Received</Th>
                    <Th className="text-right">Balance</Th>
                    <Th>Due</Th>
                    <Th>Status</Th>
                    <Th />
                  </Tr>
                </thead>
                <tbody>
                  {pg.pageRows.map((i) => {
                    const p = invPaid(i);
                    const pl = plans.find((x) => x.id === i.planId);
                    const st = invStatus(i);
                    return (
                      <Tr key={i.id} className="cursor-pointer hover:[&>td]:bg-muted" onClick={() => nav(`/billing/${i.id}`)}>
                        <Td>
                          <b>{i.number}</b>
                          <div className="text-xs text-muted-foreground">{fmtDate(i.issueDate)}</div>
                        </Td>
                        <Td>
                          {clientOf(i.clientId)?.businessName}
                          <div className="font-mono text-xs text-muted-foreground">{clientOf(i.clientId)?.code}</div>
                        </Td>
                        <Td>
                          {i.kind === 'plan' ? (
                            <Badge tone="primary">{pl ? planLabel(pl) : 'Plan'}</Badge>
                          ) : (
                            <Badge tone="muted">Extra work</Badge>
                          )}
                        </Td>
                        <Td className="text-right font-semibold">{money(i.amount)}</Td>
                        <Td>
                          <div className="flex items-center justify-between text-xs">
                            <span>{money(p)}</span>
                            <span className="text-muted-foreground">{i.amount ? Math.round((p / i.amount) * 100) : 0}%</span>
                          </div>
                          <Bar done={p} total={i.amount} cls={p >= i.amount ? 'g' : ''} />
                        </Td>
                        <Td className={st === 'Overdue' ? 'text-right font-semibold text-danger' : 'text-right'}>{money(invBalance(i))}</Td>
                        <Td>{fmtDate(i.dueDate)}</Td>
                        <Td>
                          <Tag s={st} />
                        </Td>
                        <Td>
                          <ChevronRight className="size-4 text-muted-foreground" />
                        </Td>
                      </Tr>
                    );
                  })}
                </tbody>
              </Table>
            </div>
            <Pagination page={pg.page} pages={pg.pages} size={pg.size} total={pg.total} onPage={pg.setPage} onSize={pg.setSize} />
          </>
        )}
      </Card>
      {adding && (
        <InvoiceForm
          onClose={() => setAdding(false)}
          onSaved={(i) => {
            setAdding(false);
            nav(`/billing/${i.id}`);
          }}
        />
      )}
    </div>
  );
}

/** Create or edit an extra invoice: client, optional plan, lines of work and dates. */
export function InvoiceForm({ edit, onClose, onSaved }: { edit?: Invoice; onClose: () => void; onSaved?: (i: Invoice) => void }) {
  const { clients, plans } = useAll();
  const toast = useToast();
  const [f, setF] = useState<Partial<Invoice>>(
    edit ?? { clientId: '', planId: '', issueDate: today(), dueDate: addDays(today(), 15), note: '', lines: [{ label: '', amount: 0 }] },
  );
  const [err, setErr] = useState('');
  const lines = f.lines ?? [];
  const setLine = (i: number, l: Partial<InvoiceLine>) => setF({ ...f, lines: lines.map((x, j) => (j === i ? { ...x, ...l } : x)) });
  const total = lines.reduce((s, l) => s + (l.amount || 0), 0);
  const save = async () => {
    try {
      const saved = await api.saveInvoice({ ...f, clientId: f.clientId ?? '', amount: total, planId: f.planId || undefined });
      toast(edit ? 'Invoice saved' : `${saved.number} created`);
      onSaved?.(saved);
      if (!onSaved) onClose();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  return (
    <Modal
      title={edit ? `Edit ${edit.number}` : 'New extra invoice'}
      sub="For one-off work outside a plan. Plan invoices are made automatically."
      onClose={onClose}
      wide
    >
      <FormRow>
        <Field label="Client">
          <Select value={f.clientId} onChange={(e) => setF({ ...f, clientId: e.target.value, planId: '' })}>
            <option value="">Choose…</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.businessName}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Related plan (optional)">
          <Select value={f.planId ?? ''} onChange={(e) => setF({ ...f, planId: e.target.value })} disabled={!f.clientId}>
            <option value="">None</option>
            {plans
              .filter((p) => p.clientId === f.clientId)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {planLabel(p)} · {fmtDate(p.startDate)}
                </option>
              ))}
          </Select>
        </Field>
      </FormRow>

      <div className="mt-4 rounded-xl border border-border">
        <div className="grid grid-cols-[1fr_150px_36px] gap-2 border-b border-border bg-muted px-3 py-2 text-xs font-semibold text-muted-foreground">
          <span>Work / item</span>
          <span className="text-right">Amount (₹)</span>
          <span />
        </div>
        <div className="grid gap-2 p-3">
          {lines.map((l, i) => (
            <div key={i} className="grid grid-cols-[1fr_150px_36px] items-center gap-2">
              <Input placeholder="e.g. Extra reel for launch" value={l.label} onChange={(e) => setLine(i, { label: e.target.value })} />
              <Input
                type="number"
                className="text-right"
                value={l.amount || ''}
                onChange={(e) => setLine(i, { amount: Number(e.target.value) })}
              />
              <Button
                variant="ghost"
                size="icon"
                disabled={lines.length === 1}
                onClick={() => setF({ ...f, lines: lines.filter((_, j) => j !== i) })}
                aria-label="Remove line"
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          ))}
          <div className="flex items-center justify-between">
            <Button variant="ghost" size="sm" onClick={() => setF({ ...f, lines: [...lines, { label: '', amount: 0 }] })}>
              <Plus className="size-4" /> Add line
            </Button>
            <span className="text-sm">
              Total <b className="ml-2 text-lg">{money(total)}</b>
            </span>
          </div>
        </div>
      </div>

      <FormRow>
        <Field label="Invoice date">
          <Input type="date" value={f.issueDate} onChange={(e) => setF({ ...f, issueDate: e.target.value })} />
        </Field>
        <Field label="Due date">
          <Input type="date" value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} />
        </Field>
      </FormRow>
      <Field label="Note on the invoice (optional)">
        <Input
          value={f.note ?? ''}
          onChange={(e) => setF({ ...f, note: e.target.value })}
          placeholder="e.g. Payment by bank transfer within 15 days"
        />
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
        <Button onClick={save}>{edit ? 'Save invoice' : 'Create invoice'}</Button>
      </Actions>
    </Modal>
  );
}
