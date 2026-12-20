import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CalendarView } from '@/features/marketing/components/CalendarView';
import { ContentTable } from '@/features/marketing/components/ContentTable';
import { PlanForm } from '@/features/marketing/components/PlanForm';
import { PlanPayments } from '@/features/marketing/components/PlanPayments';
import type { Counter } from '@/features/marketing/lib/plans';
import { paidOf } from '@/features/marketing/lib/payments';
import { invBalance, invPaid, invStatus } from '@/features/finance/lib/invoiceStatus';
import { api } from '@/shared/api/index';
import { fmtDate } from '@/shared/lib/dates';
import { money } from '@/shared/lib/format';
import { planLabel, planQuota, planStatus } from '@/features/marketing/lib/plans';
import { useAll } from '@/shared/hooks/useAll';
import { useAuth } from '@/shared/hooks/auth';
import { useQuery } from '@/shared/hooks/useQuery';
import { useToast } from '@/shared/hooks/toast';
import { Bar, Button, Card, Empty, Note, PageHead, Table, Tabs, Tag, Td, Th, Tr, useConfirm } from '@/shared/ui';

export function PlanDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { clients, plans, contents, members, loaded } = useAll();
  const { can, role } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [tab, setTab] = useState<'calendar' | 'content' | 'billing'>('calendar');
  const [edit, setEdit] = useState(false);
  const inv = useQuery(() => api.listInvoices());
  const plan = plans.find((p) => p.id === id);
  const q = useMemo(() => (plan ? planQuota(plan, contents) : null), [plan, contents]);
  if (!loaded) return null;
  if (!plan || !q)
    return (
      <Empty>
        Plan not found. <Link to="/marketing/plans">Back to plans</Link>
      </Empty>
    );
  const client = clients.find((c) => c.id === plan.clientId);
  const st = planStatus(plan);
  const quota = (label: string, v: Counter) => (
    <div className="rounded-xl border border-border bg-muted p-3.5">
      <div className="flex items-center justify-between gap-2.5">
        <b>{label}</b>
        <span>
          <b className="text-lg">{v.done}</b>/{v.total} posted
        </span>
      </div>
      <Bar done={v.done} total={v.total} />
      <div className="mt-2 grid grid-cols-3 gap-1 text-xs text-muted-foreground">
        <span>Planned {v.planned}</span>
        <span>In progress {v.inProgress}</span>
        <span>Approved {v.approved}</span>
        <span>Scheduled {v.scheduled}</span>
        <span className="font-semibold text-foreground">Pending {Math.max(0, v.total - v.done)}</span>
        <span>{v.total ? Math.round((v.done / v.total) * 100) : 0}% done</span>
      </div>
    </div>
  );
  const mine = (inv.data ?? []).filter((i) => i.planId === plan.id);
  return (
    <div>
      <PageHead
        title={`${client?.businessName} · ${planLabel(plan)}`}
        sub={`${fmtDate(plan.startDate)} → ${fmtDate(plan.endDate)} · Posting days: ${plan.postingDays.join(', ') || '—'} · Fee ${money(plan.totalCost)}`}
      >
        <Tag s={st} />
        {can('plans', 'edit') && (
          <Button variant="secondary" size="sm" onClick={() => setEdit(true)}>
            Edit plan
          </Button>
        )}
        {can('plans', 'edit') && st === 'Active' && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              confirm.ask('Close this plan? The client becomes Inactive if they have no other active plan.', async () => {
                await api.setPlanStatus(plan.id, 'Completed');
                toast('Plan closed');
              })
            }
          >
            Close plan
          </Button>
        )}
        {can('plans', 'edit') && st !== 'Active' && st !== 'Completed' && (
          <Button
            variant="secondary"
            size="sm"
            onClick={async () => {
              await api.setPlanStatus(plan.id, 'Active');
              toast('Plan activated');
            }}
          >
            Activate
          </Button>
        )}
        {can('plans', 'delete') && (
          <Button
            variant="danger"
            size="sm"
            onClick={() =>
              confirm.ask('Delete this plan and all its content?', async () => {
                await api.deletePlan(plan.id);
                nav('/marketing/plans');
              })
            }
          >
            Delete
          </Button>
        )}
      </PageHead>
      {plan.type === 'Custom' && plan.note && <Note tone="info">Custom plan: {plan.note}</Note>}
      <Card>
        <h3>Deliverables this package</h3>
        <p className="text-xs text-muted-foreground">
          Only Posted items count as delivered. A script is not a video and a scheduled post is not posted.
        </p>
        <div className="mt-3 grid grid-cols-1 gap-3.5 lg:grid-cols-3">
          {quota('Reels', q.reels)}
          {quota('Posters', q.posts)}
          {quota('Stories', q.stories)}
        </div>
        <div className="mt-4">
          <div className="flex items-center justify-between gap-2.5">
            <span>Ads money spent on Meta (all runs)</span>
            <b>
              {money(q.adsUsed)} of {money(paidOf(plan, 'ads'))} paid
            </b>
          </div>
          <Bar done={q.adsUsed} total={paidOf(plan, 'ads')} cls={q.adsUsed > paidOf(plan, 'ads') ? 'r' : ''} />
        </div>
      </Card>
      <PlanPayments
        plan={plan}
        contents={contents}
        members={members}
        canPay={role?.level === 'admin' || can('billing', 'edit')}
        isAdmin={role?.level === 'admin'}
      />
      <Tabs
        tabs={[
          ['calendar', 'Calendar'],
          ['content', 'Content'],
          ['billing', 'Billing'],
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'calendar' && <CalendarView lockClientId={plan.clientId} lockPlanId={plan.id} />}
      {tab === 'content' && (
        <Card>
          <ContentTable lockPlanId={plan.id} />
        </Card>
      )}
      {tab === 'billing' && (
        <Card>
          {mine.length === 0 ? (
            <Empty>No invoices for this plan yet.</Empty>
          ) : (
            <Table>
              <thead>
                <Tr>
                  <Th>Invoice</Th>
                  <Th>For</Th>
                  <Th className="text-right">Amount</Th>
                  <Th className="text-right">Received</Th>
                  <Th className="text-right">Balance</Th>
                  <Th>Due</Th>
                  <Th>Status</Th>
                </Tr>
              </thead>
              <tbody>
                {mine.map((i) => (
                  <Tr key={i.id} className="cursor-pointer hover:[&>td]:bg-muted" onClick={() => nav(`/billing/${i.id}`)}>
                    <Td>
                      <b>{i.number}</b>
                    </Td>
                    <Td>{i.kind === 'plan' ? 'Plan fee & ads budget' : 'Extra work'}</Td>
                    <Td className="text-right">{money(i.amount)}</Td>
                    <Td className="text-right">{money(invPaid(i))}</Td>
                    <Td className="text-right font-semibold">{money(invBalance(i))}</Td>
                    <Td>{fmtDate(i.dueDate)}</Td>
                    <Td>
                      <Tag s={invStatus(i)} />
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      )}
      {edit && <PlanForm edit={plan} onClose={() => setEdit(false)} />}
      {confirm.node}
    </div>
  );
}
