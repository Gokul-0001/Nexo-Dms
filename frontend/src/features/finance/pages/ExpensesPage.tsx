import { useState } from 'react';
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
  const rows = (exp.data ?? [])
    .filter((e) => (!cf || e.clientId === cf) && (!cat || e.category === cat))
    .sort((a, b) => b.date.localeCompare(a.date));
  const pg = usePagination(rows, cf + '|' + cat);
  const totalExp = (exp.data ?? []).reduce((s, e) => s + e.amount, 0);
  const income = (inv.data ?? []).reduce((s, i) => s + i.payments.reduce((a, p) => a + p.amount, 0), 0);
  const byClient = clients.map((c) => {
    const e = (exp.data ?? []).filter((x) => x.clientId === c.id).reduce((s, x) => s + x.amount, 0);
    const r = (inv.data ?? []).filter((i) => i.clientId === c.id).reduce((s, i) => s + i.payments.reduce((a, p) => a + p.amount, 0), 0);
    return { c, e, r };
  });
  return (
    <div>
      <PageHead title="Expenses" sub="Costs per client or general, including ads spend.">
        {can('expenses', 'create') && (
          <Button onClick={() => setF({ date: today(), category: 'Ads spend', description: '', amount: 0 })}>+ Add expense</Button>
        )}
      </PageHead>
      <StatGrid cols={3}>
        <StatCard label="Total expenses" icon="expenses" value={money(totalExp)} />
        <StatCard label="Payments received" icon="money" value={money(income)} />
        <StatCard label="Net" icon="trend" tone={income - totalExp >= 0 ? 'success' : 'danger'} value={money(income - totalExp)} />
      </StatGrid>
      <Card>
        <h3>By client</h3>
        <Table>
          <thead>
            <Tr>
              <Th>Client</Th>
              <Th>Received</Th>
              <Th>Expenses</Th>
              <Th>Net</Th>
            </Tr>
          </thead>
          <tbody>
            {byClient.map(({ c, e, r }) => (
              <Tr key={c.id}>
                <Td>{c.businessName}</Td>
                <Td>{money(r)}</Td>
                <Td>{money(e)}</Td>
                <Td style={{ color: r - e >= 0 ? 'var(--success)' : 'var(--danger)' }}>{money(r - e)}</Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      </Card>
      <Filters>
        <Select value={cf} onChange={(e) => setCf(e.target.value)}>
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
      </Filters>
      <Card>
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
                    <Th>Client</Th>
                    <Th>Amount</Th>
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
                      </Td>
                      <Td>{money(e.amount)}</Td>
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
            <Field label="Plan (optional)">
              <Select value={f.planId ?? ''} onChange={(e) => setF({ ...f, planId: e.target.value || undefined })}>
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
