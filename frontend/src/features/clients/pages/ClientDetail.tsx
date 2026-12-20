import { invBalance, invPaid, invStatus } from '@/features/finance/lib/invoiceStatus';
import { useState } from 'react';
import { adsTotals } from '@/features/marketing/lib/payments';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { PlanForm } from '@/features/marketing';
import { api } from '@/shared/api/index';
import { serviceLabel } from '@/shared/config/services';
import { useAll } from '@/shared/hooks/useAll';
import { useAuth } from '@/shared/hooks/auth';
import { useQuery } from '@/shared/hooks/useQuery';
import { fmtDT, fmtDate, today } from '@/shared/lib/dates';
import { money } from '@/shared/lib/format';
import { Card, Empty, StatCard, StatGrid, Table, Tabs, Tag, Td, Th, Tr, useConfirm } from '@/shared/ui';
import { ClientEditModal } from '../components/ClientEditModal';
import { ClientHero } from '../components/ClientHero';
import { ClientMarketing } from '../components/ClientMarketing';
import { ClientOverview } from '../components/ClientOverview';
import { ClientStatusModal } from '../components/ClientStatusModal';

export function ClientDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { clients, plans, contents, loaded } = useAll();
  const { can } = useAuth();
  const confirm = useConfirm();
  const [tab, setTab] = useState<string>('general');
  const [editing, setEditing] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [newPlan, setNewPlan] = useState(false);
  const invoices = useQuery(() => api.listInvoices());
  const act = useQuery(() => api.listActivity());
  const client = clients.find((c) => c.id === id);

  if (!loaded) return null;
  if (!client)
    return (
      <Empty>
        Client not found.{' '}
        <Link className="text-primary" to="/clients">
          Back to clients
        </Link>
      </Empty>
    );

  const myPlans = plans.filter((p) => p.clientId === client.id).sort((a, b) => b.startDate.localeCompare(a.startDate));
  const myContent = contents.filter((c) => c.clientId === client.id);
  const myInv = (invoices.data ?? []).filter((i) => i.clientId === client.id);
  const myAct = (act.data ?? [])
    .filter(
      (a) =>
        a.detail.toLowerCase().includes(client.businessName.toLowerCase()) ||
        myContent.some((c) => c.id === a.entityId) ||
        myPlans.some((p) => p.id === a.entityId) ||
        a.entityId === client.id,
    )
    .slice(0, 40);
  const leads = myContent.reduce((s, c) => s + adsTotals(c).leads, 0);
  const converted = myContent.reduce((s, c) => s + adsTotals(c).converted, 0);
  const posted = myContent.filter((c) => c.publish.status === 'Posted').length;
  const running = myPlans.filter((p) => p.status === 'Active' && p.endDate >= today()).length;
  const due = myInv.reduce((s, i) => s + i.amount - i.payments.reduce((x, p) => x + p.amount, 0), 0);

  return (
    <div>
      <ClientHero
        client={client}
        canEdit={can('clients', 'edit')}
        canDelete={can('clients', 'delete')}
        onEdit={() => setEditing(true)}
        onToggleStatus={() => setSwitching(true)}
        onDelete={() =>
          confirm.ask(`Delete ${client.businessName} with all plans and content?`, async () => {
            await api.deleteClient(client.id);
            nav('/clients');
          })
        }
      />

      <StatGrid>
        <StatCard label="Marketing plans" icon="plans" value={myPlans.length} hint={`${running} running`} />
        <StatCard label="Content" icon="content" value={myContent.length} hint={`${posted} posted`} />
        <StatCard
          label="Ads budget"
          icon="money"
          value={money(myContent.reduce((s, c) => s + (c.ads.enabled ? c.ads.amount : 0), 0))}
          hint={`${leads} leads · ${converted} converted`}
        />
        <StatCard
          label="Outstanding payment"
          icon="clock"
          tone={due > 0 ? 'warning' : 'success'}
          value={money(due)}
          hint={`${myInv.length} invoice${myInv.length === 1 ? '' : 's'}`}
        />
      </StatGrid>

      <Tabs
        tabs={[
          ['general', 'General'],
          ...client.services.map((k) => [k, serviceLabel(k)] as [string, string]),
          ['billing', 'Billing'],
          ['activity', 'Activity'],
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'general' && <ClientOverview client={client} onOpenService={setTab} />}

      {tab === 'marketing' && (
        <ClientMarketing
          clientId={client.id}
          plans={myPlans}
          contents={myContent}
          canCreatePlan={can('plans', 'create')}
          socials={client.socials ?? []}
          canSeePasswords={can('clients', 'edit')}
          onNewPlan={() => setNewPlan(true)}
        />
      )}

      {tab === 'billing' && (
        <Card>
          <h3>Invoices</h3>
          <p className="mt-0 mb-3 text-xs text-muted-foreground">Click an invoice to open it, record payments or print it.</p>
          {myInv.length === 0 ? (
            <Empty>No invoices yet. Each plan gets its invoice automatically.</Empty>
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
                {myInv.map((i) => (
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

      {tab === 'activity' && (
        <Card>
          <h3>Activity</h3>
          {myAct.length === 0 ? (
            <Empty>No activity yet.</Empty>
          ) : (
            <Table>
              <tbody>
                {myAct.map((a) => (
                  <Tr key={a.id}>
                    <Td>
                      {a.action}
                      <div className="text-xs text-muted-foreground">{a.detail}</div>
                    </Td>
                    <Td className="text-xs text-muted-foreground">{fmtDT(a.at)}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      )}

      {switching && <ClientStatusModal client={client} onClose={() => setSwitching(false)} />}
      {editing && <ClientEditModal client={client} all={clients} onClose={() => setEditing(false)} />}
      {newPlan && <PlanForm clientId={client.id} onClose={() => setNewPlan(false)} />}
      {confirm.node}
    </div>
  );
}
