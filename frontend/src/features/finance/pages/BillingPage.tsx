import { useState } from 'react';
import { Invoice } from '@/shared/types/index';
import { api } from '@/shared/api/index';
import { fmtDate, today } from '@/shared/lib/dates';
import { invStatus } from '@/features/finance/lib/invoiceStatus';
import { money } from '@/shared/lib/format';
import { useAll } from '@/shared/hooks/useAll';
import { useAuth } from '@/shared/hooks/auth';
import { useQuery } from '@/shared/hooks/useQuery';
import { useToast } from '@/shared/hooks/toast';
import {
  Actions,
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
  useConfirm,
  usePagination,
} from '@/shared/ui';

export function BillingPage() {
  const { clients, plans } = useAll();
  const inv = useQuery(() => api.listInvoices());
  const { can } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [f, setF] = useState<Partial<Invoice> | null>(null);
  const [pay, setPay] = useState<{ inv: Invoice; amount: number; date: string; method: string } | null>(null);
  const [err, setErr] = useState('');
  const [cf, setCf] = useState('');
  const [sf, setSf] = useState('');
  const rows = (inv.data ?? [])
    .filter((i) => (!cf || i.clientId === cf) && (!sf || invStatus(i) === sf))
    .sort((a, b) => b.issueDate.localeCompare(a.issueDate));
  const pg = usePagination(rows, cf + '|' + sf);
  const all = inv.data ?? [];
  const total = all.reduce((s, i) => s + i.amount, 0);
  const paid = all.reduce((s, i) => s + i.payments.reduce((a, p) => a + p.amount, 0), 0);
  return (
    <div>
      <PageHead title="Billing" sub="Invoices and payments per client and plan.">
        {can('billing', 'create') && (
          <Button
            onClick={() => {
              setErr('');
              setF({ clientId: '', amount: 0, issueDate: today(), dueDate: '', note: '' });
            }}
          >
            + New invoice
          </Button>
        )}
      </PageHead>
      <StatGrid cols={3}>
        <StatCard label="Invoiced" icon="file" value={money(total)} />
        <StatCard label="Received" icon="money" tone="success" value={money(paid)} />
        <StatCard label="Outstanding" icon="clock" tone="warning" value={money(total - paid)} />
      </StatGrid>
      <Filters>
        <Select value={cf} onChange={(e) => setCf(e.target.value)}>
          <option value="">All clients</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.businessName}
            </option>
          ))}
        </Select>
        <Select value={sf} onChange={(e) => setSf(e.target.value)}>
          <option value="">Any status</option>
          {['Unpaid', 'Partial', 'Paid', 'Overdue'].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </Select>
      </Filters>
      <Card>
        {rows.length === 0 ? (
          <Empty>No invoices.</Empty>
        ) : (
          <>
            <div className="overflow-auto">
              <Table>
                <thead>
                  <Tr>
                    <Th>Invoice</Th>
                    <Th>Client / plan</Th>
                    <Th>Amount</Th>
                    <Th>Paid</Th>
                    <Th>Due</Th>
                    <Th>Status</Th>
                    <Th />
                  </Tr>
                </thead>
                <tbody>
                  {pg.pageRows.map((i) => {
                    const p = i.payments.reduce((s, x) => s + x.amount, 0);
                    const pl = plans.find((x) => x.id === i.planId);
                    return (
                      <Tr key={i.id}>
                        <Td>
                          <b>{i.number}</b>
                          <div className="text-xs text-muted-foreground">{fmtDate(i.issueDate)}</div>
                        </Td>
                        <Td>
                          {clients.find((c) => c.id === i.clientId)?.businessName}
                          <div className="text-xs text-muted-foreground">{pl ? `${pl.type} plan` : '—'}</div>
                        </Td>
                        <Td>{money(i.amount)}</Td>
                        <Td>{money(p)}</Td>
                        <Td>{fmtDate(i.dueDate)}</Td>
                        <Td>
                          <Tag s={invStatus(i)} />
                        </Td>
                        <Td>
                          <div className="flex flex-wrap items-center gap-2">
                            {can('billing', 'edit') && p < i.amount && (
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => setPay({ inv: i, amount: i.amount - p, date: today(), method: 'UPI' })}
                              >
                                Record payment
                              </Button>
                            )}
                            {can('billing', 'delete') && (
                              <Button
                                variant="danger"
                                size="sm"
                                onClick={() => confirm.ask(`Delete ${i.number}?`, () => api.deleteInvoice(i.id))}
                              >
                                ✕
                              </Button>
                            )}
                          </div>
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
      {f && (
        <Modal title="New invoice" onClose={() => setF(null)}>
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
          <Field label="Marketing plan (optional)">
            <Select
              value={f.planId ?? ''}
              onChange={(e) => {
                const p = plans.find((x) => x.id === e.target.value);
                setF({ ...f, planId: e.target.value, amount: p ? p.totalCost : f.amount });
              }}
            >
              <option value="">None</option>
              {plans
                .filter((p) => p.clientId === f.clientId)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.type} · {p.startDate}
                  </option>
                ))}
            </Select>
          </Field>
          <FormRow>
            <Field label="Amount (₹)">
              <Input type="number" value={f.amount || ''} onChange={(e) => setF({ ...f, amount: Number(e.target.value) })} />
            </Field>
            <Field label="Issue date">
              <Input type="date" value={f.issueDate} onChange={(e) => setF({ ...f, issueDate: e.target.value })} />
            </Field>
            <Field label="Due date">
              <Input type="date" value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} />
            </Field>
          </FormRow>
          <Field label="Note">
            <Input value={f.note ?? ''} onChange={(e) => setF({ ...f, note: e.target.value })} />
          </Field>
          {err && <Note tone="danger">{err}</Note>}
          <Actions>
            <Button variant="secondary" onClick={() => setF(null)}>
              Cancel
            </Button>
            <Button
              onClick={async () => {
                if (!f.clientId || !f.amount) return setErr('Choose a client and enter the amount');
                await api.saveInvoice({ ...f, planId: f.planId || undefined } as Invoice);
                toast('Invoice created');
                setF(null);
              }}
            >
              Create
            </Button>
          </Actions>
        </Modal>
      )}
      {pay && (
        <Modal title={`Record payment · ${pay.inv.number}`} onClose={() => setPay(null)}>
          <FormRow>
            <Field label="Amount (₹)">
              <Input type="number" value={pay.amount || ''} onChange={(e) => setPay({ ...pay, amount: Number(e.target.value) })} />
            </Field>
            <Field label="Date">
              <Input type="date" value={pay.date} onChange={(e) => setPay({ ...pay, date: e.target.value })} />
            </Field>
          </FormRow>
          <Field label="Method">
            <Select value={pay.method} onChange={(e) => setPay({ ...pay, method: e.target.value })}>
              {['UPI', 'Bank transfer', 'Cash', 'Card', 'Cheque'].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </Select>
          </Field>
          <Actions>
            <Button variant="secondary" onClick={() => setPay(null)}>
              Cancel
            </Button>
            <Button
              onClick={async () => {
                if (!pay.amount) return;
                await api.addPayment(pay.inv.id, { amount: pay.amount, date: pay.date, method: pay.method, note: '' });
                toast('Payment recorded');
                setPay(null);
              }}
            >
              Save
            </Button>
          </Actions>
        </Modal>
      )}
      {confirm.node}
    </div>
  );
}
