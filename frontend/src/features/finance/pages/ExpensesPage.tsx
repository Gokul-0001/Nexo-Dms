import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { invPaid } from '@/features/finance/lib/invoiceStatus';
import { planLabel } from '@/features/marketing/lib/plans';
import { Expense } from '@/shared/types/index';
import { api } from '@/shared/api/index';
import { fmtDate, today } from '@/shared/lib/dates';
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

const CATS = ['Ads spend', 'Equipment', 'Freelancer', 'Travel', 'Software', 'Salary', 'Other'];

export function ExpensesPage() {
  const { clients, plans } = useAll();
  const exp = useQuery(() => api.listExpenses());
  const inv = useQuery(() => api.listInvoices());
  const { can } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [f, setF] = useState<Partial<Expense> | null>(null);
  const [cf, setCf] = useState('');
  const [cat, setCat] = useState('');
  const [pf, setPf] = useState('');
  const [q, setQ] = useState('');
  const nav = useNavigate();
  const planName = (id?: string) => {
    const p = plans.find((x) => x.id === id);
    return p ? `${planLabel(p)} · ${fmtDate(p.startDate)}` : '';
  };
  const invoiceOf = (planId?: string) => (inv.data ?? []).find((i) => i.kind === 'plan' && i.planId === planId);
  const rows = (exp.data ?? [])
    .filter(
      (e) =>
        (!cf || e.clientId === cf) &&
        (!cat || e.category === cat) &&
        (!pf || (pf === 'none' ? !e.planId : e.planId === pf)) &&
        (!q || `${e.description} ${e.category}`.toLowerCase().includes(q.toLowerCase())),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  const pg = usePagination(rows, [cf, cat, pf, q].join('|'));
  const totalExp = (exp.data ?? []).reduce((s, e) => s + e.amount, 0);
  const income = (inv.data ?? []).reduce((s, i) => s + invPaid(i), 0);
  // Per plan: received on its invoices (plan + extra) and expenses linked to it.
  const byPlan = plans
    .map((p) => ({
      p,
      r: (inv.data ?? []).filter((i) => i.planId === p.id).reduce((s, i) => s + invPaid(i), 0),
      e: (exp.data ?? []).filter((x) => x.planId === p.id).reduce((s, x) => s + x.amount, 0),
      invId: invoiceOf(p.id)?.id,
    }))
    .filter((x) => x.r > 0 || x.e > 0)
    .sort((a, b) => b.p.startDate.localeCompare(a.p.startDate));
  const general = (exp.data ?? []).filter((x) => !x.planId).reduce((s, x) => s + x.amount, 0);
  return (
    <div>
      <PageHead title="Expenses" sub="Costs per client and plan. Expenses linked to a plan show on its invoice with the profit.">
        {can('expenses', 'create') && (
          <Button onClick={() => setF({ date: today(), category: 'Ads spend', description: '', amount: 0 })}>+ Add expense</Button>
        )}
      </PageHead>
      <StatGrid cols={3}>
        <StatCard label="Total expenses" icon="expenses" value={money(totalExp)} />
        <StatCard label="Payments received" icon="money" tone="success" value={money(income)} />
        <StatCard label="Net" icon="trend" tone={income - totalExp >= 0 ? 'success' : 'danger'} value={money(income - totalExp)} />
      </StatGrid>
      <Card>
        <h3 className="m-0">Profit by plan</h3>
        <p className="mt-1 mb-3 text-xs text-muted-foreground">
          Money received on each plan's invoices minus the expenses linked to that plan. Click a row to open its invoice.
        </p>
        <div className="overflow-auto">
          <Table>
            <thead>
              <Tr>
                <Th>Client · plan</Th>
                <Th className="text-right">Received</Th>
                <Th className="text-right">Expenses</Th>
                <Th className="text-right">Profit</Th>
              </Tr>
            </thead>
            <tbody>
              {byPlan.map(({ p, r, e, invId }) => (
                <Tr
                  key={p.id}
                  className={invId ? 'cursor-pointer hover:[&>td]:bg-muted' : ''}
                  onClick={() => invId && nav(`/billing/${invId}`)}
                >
                  <Td>
                    {clients.find((c) => c.id === p.clientId)?.businessName}
                    <div className="text-xs text-muted-foreground">{planName(p.id)}</div>
                  </Td>
                  <Td className="text-right">{money(r)}</Td>
                  <Td className="text-right">{money(e)}</Td>
                  <Td className={r - e >= 0 ? 'text-right font-semibold text-success' : 'text-right font-semibold text-danger'}>
                    {money(r - e)}
                  </Td>
                </Tr>
              ))}
              {general > 0 && (
                <Tr>
                  <Td className="text-muted-foreground">General (not tied to a plan)</Td>
                  <Td className="text-right">—</Td>
                  <Td className="text-right">{money(general)}</Td>
                  <Td className="text-right font-semibold text-danger">{money(-general)}</Td>
                </Tr>
              )}
            </tbody>
          </Table>
        </div>
      </Card>
      <Card>
        <Filters className="items-center">
          <div className="relative !min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="w-full pl-8" placeholder="Search description or category" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <Select
            className="!w-[170px]"
            value={cf}
            onChange={(e) => {
              setCf(e.target.value);
              setPf('');
            }}
          >
            <option value="">All clients</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.businessName}
              </option>
            ))}
          </Select>
          <Select value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="">All categories</option>
            {CATS.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
          <Select className="!w-[210px]" value={pf} onChange={(e) => setPf(e.target.value)}>
            <option value="">All plans</option>
            <option value="none">Not tied to a plan</option>
            {plans
              .filter((p) => !cf || p.clientId === cf)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {cf ? '' : `${clients.find((c) => c.id === p.clientId)?.businessName} · `}
                  {planName(p.id)}
                </option>
              ))}
          </Select>
        </Filters>
        {rows.length === 0 ? (
          <Empty>No expenses.</Empty>
        ) : (
          <>
            <div className="overflow-auto">
              <Table>
                <thead>
                  <Tr>
                    <Th>Date</Th>
                    <Th>Category</Th>
                    <Th>Description</Th>
                    <Th>Client · plan</Th>
                    <Th className="text-right">Amount</Th>
                    <Th />
                  </Tr>
                </thead>
                <tbody>
                  {pg.pageRows.map((e) => (
                    <Tr key={e.id}>
                      <Td>{fmtDate(e.date)}</Td>
                      <Td>
                        <Tag s="Planned">{e.category}</Tag>
                      </Td>
                      <Td>{e.description}</Td>
                      <Td>
                        {clients.find((c) => c.id === e.clientId)?.businessName ?? <span className="text-muted-foreground">General</span>}
                        {e.planId && (
                          <div className="text-xs">
                            {invoiceOf(e.planId) ? (
                              <Link className="text-primary" to={`/billing/${invoiceOf(e.planId)!.id}`}>
                                {planName(e.planId)} · {invoiceOf(e.planId)!.number}
                              </Link>
                            ) : (
                              <span className="text-muted-foreground">{planName(e.planId)}</span>
                            )}
                          </div>
                        )}
                      </Td>
                      <Td className="text-right font-medium">{money(e.amount)}</Td>
                      <Td>
                        <div className="flex flex-wrap items-center gap-2">
                          {can('expenses', 'edit') && (
                            <Button variant="secondary" size="sm" onClick={() => setF(e)}>
                              Edit
                            </Button>
                          )}
                          {can('expenses', 'delete') && (
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() => confirm.ask('Delete this expense?', () => api.deleteExpense(e.id))}
                            >
                              ✕
                            </Button>
                          )}
                        </div>
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </div>
            <Pagination page={pg.page} pages={pg.pages} size={pg.size} total={pg.total} onPage={pg.setPage} onSize={pg.setSize} />
          </>
        )}
      </Card>
      {f && (
        <Modal title={f.id ? 'Edit expense' : 'Add expense'} onClose={() => setF(null)}>
          <FormRow>
            <Field label="Date">
              <Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
            </Field>
            <Field label="Category">
              <Select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
                {CATS.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Select>
            </Field>
          </FormRow>
          <Field label="Description">
            <Input value={f.description ?? ''} onChange={(e) => setF({ ...f, description: e.target.value })} />
          </Field>
          <FormRow>
            <Field label="Amount (₹)">
              <Input type="number" value={f.amount || ''} onChange={(e) => setF({ ...f, amount: Number(e.target.value) })} />
            </Field>
            <Field label="Client (optional)">
              <Select value={f.clientId ?? ''} onChange={(e) => setF({ ...f, clientId: e.target.value || undefined, planId: undefined })}>
                <option value="">General</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.businessName}
                  </option>
                ))}
              </Select>
            </Field>
          </FormRow>
          {f.clientId && (
            <Field label="Plan (optional, shows on the plan's invoice)">
              <Select value={f.planId ?? ''} onChange={(e) => setF({ ...f, planId: e.target.value || undefined })}>
                <option value="">None</option>
                {plans
                  .filter((p) => p.clientId === f.clientId)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {planName(p.id)}
                    </option>
                  ))}
              </Select>
            </Field>
          )}
          <Actions>
            <Button variant="secondary" onClick={() => setF(null)}>
              Cancel
            </Button>
            <Button
              onClick={async () => {
                if (!f.amount) return;
                await api.saveExpense(f as Expense);
                toast('Expense saved');
                setF(null);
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
