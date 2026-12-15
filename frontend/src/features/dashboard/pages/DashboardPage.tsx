import { Link } from 'react-router-dom';
import { clientActive } from '@/features/clients/lib/clientStatus';
import { durationText, fmtDT, fmtDate, today } from '@/shared/lib/dates';
import { isDelayed, lateStages, stageDelay } from '@/features/marketing/lib/delay';
import { isDone } from '@/features/marketing/lib/content';
import { PipelineBoard } from '../components/PipelineBoard';
import { planStatus } from '@/features/marketing/lib/plans';
import { useAll } from '@/shared/hooks/useAll';
import { useAuth } from '@/shared/hooks/auth';
import { useContentUI } from '@/features/marketing';
import { Badge, Card, Empty, PageHead, StatCard, StatGrid, Table, Tag, Td, Tr } from '@/shared/ui';

export function DashboardPage() {
  const { clients, plans, contents, members, loaded } = useAll();
  const { user, can, role } = useAuth();
  const ui = useContentUI();
  if (!loaded) return null;
  const now = Date.now();
  const t = today();
  const delayed = contents.filter((c) => isDelayed(c, now) && c.publish.status !== 'Posted');
  const todays = contents.filter((c) => c.publish.scheduledAt.slice(0, 10) === t);
  const shoots = contents
    .flatMap((c) => c.stages.filter((s) => s.key === 'shoot' && !isDone(s)).map((s) => ({ c, s })))
    .sort((a, b) => a.s.plannedAt.localeCompare(b.s.plannedAt))
    .slice(0, 5);
  const ads = contents.filter((c) => c.ads.enabled && (c.ads.status === 'Ads active' || c.ads.status === 'Set up'));
  const activePlans = plans.filter((p) => planStatus(p) === 'Active');
  const mine = contents.flatMap((c) => c.stages.filter((s) => s.assigneeIds.includes(user!.id) && !isDone(s)).map((s) => ({ c, s })));
  const name = (id: string) => clients.find((c) => c.id === id)?.businessName ?? '';
  const person = (ids: string[]) =>
    ids
      .map((id) => members.find((m) => m.id === id)?.name)
      .filter(Boolean)
      .join(', ') || 'No owner';
  const lateRows = delayed
    .flatMap((c) => lateStages(c, now).map((s) => ({ c, s })))
    .sort((a, b) => stageDelay(b.s, now) - stageDelay(a.s, now));
  const overview = role?.level !== 'team';

  return (
    <div>
      <PageHead
        title={`Hello, ${user!.name}`}
        sub={new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
      />
      <StatGrid>
        <StatCard label="Active clients" icon="clients" value={clients.filter((c) => clientActive(c)).length} />
        <StatCard label="Marketing plans running" icon="plans" value={activePlans.length} />
        <StatCard label="Posts scheduled today" icon="calendar" value={todays.length} />
        <StatCard label="Delayed items" icon="alert" tone={delayed.length ? 'danger' : 'default'} value={delayed.length} />
      </StatGrid>
      {overview && <PipelineBoard plans={activePlans} contents={contents} clients={clients} now={now} />}
      <Card>
        <h3>Delayed items ({lateRows.length})</h3>
        <p className="text-xs text-muted-foreground">Everything past its deadline. The owner must enter a reason on the stage.</p>
        {lateRows.length === 0 ? (
          <Empty>Nothing delayed</Empty>
        ) : (
          <div className="mt-2 overflow-auto">
            <Table>
              <tbody>
                {lateRows.slice(0, 10).map(({ c, s }) => (
                  <Tr className="cursor-pointer hover:[&>td]:bg-muted" key={c.id + s.key} onClick={() => ui.open(c.id)}>
                    <Td>
                      <b>{c.name}</b>
                      <div className="text-xs text-muted-foreground">
                        {c.code} · {name(c.clientId)}
                      </div>
                    </Td>
                    <Td>{s.name}</Td>
                    <Td>{person(s.assigneeIds)}</Td>
                    <Td>
                      <Badge tone="danger">{durationText(stageDelay(s, now))} late</Badge>
                    </Td>
                    <Td className="max-w-[280px]">
                      {s.delayReason ? s.delayReason : <span className="text-danger">No reason entered</span>}
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </div>
        )}
      </Card>
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
        <Card>
          <h3>Today's schedule</h3>
          {todays.length === 0 ? (
            <Empty>Nothing scheduled today</Empty>
          ) : (
            <Table>
              <tbody>
                {todays.map((c) => (
                  <Tr className="cursor-pointer hover:[&>td]:bg-muted" key={c.id} onClick={() => ui.open(c.id)}>
                    <Td>
                      <b>{c.name}</b>
                      <div className="text-xs text-muted-foreground">{name(c.clientId)}</div>
                    </Td>
                    <Td>{fmtDT(c.publish.scheduledAt)}</Td>
                    <Td>
                      <Tag s={c.publish.status} />
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
        <Card>
          <h3>Upcoming shoots</h3>
          {shoots.length === 0 ? (
            <Empty>No shoots pending</Empty>
          ) : (
            <Table>
              <tbody>
                {shoots.map(({ c, s }) => (
                  <Tr className="cursor-pointer hover:[&>td]:bg-muted" key={c.id} onClick={() => ui.open(c.id)}>
                    <Td>
                      <b>{c.name}</b>
                      <div className="text-xs text-muted-foreground">
                        {s.assigneeIds.map((id) => members.find((m) => m.id === id)?.name).join(', ') || 'No cameraman'}
                      </div>
                    </Td>
                    <Td>{fmtDT(s.plannedAt)}</Td>
                    <Td>
                      <Tag s={s.status} />
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
        <Card>
          <h3>Meta Ads running or planned</h3>
          {ads.length === 0 ? (
            <Empty>No ads active</Empty>
          ) : (
            <Table>
              <tbody>
                {ads.map((c) => (
                  <Tr className="cursor-pointer hover:[&>td]:bg-muted" key={c.id} onClick={() => ui.open(c.id, 'ads')}>
                    <Td>
                      <b>{c.name}</b>
                      <div className="text-xs text-muted-foreground">{name(c.clientId)}</div>
                    </Td>
                    <Td>₹{c.ads.amount}</Td>
                    <Td>{fmtDT(c.ads.startAt)}</Td>
                    <Td>
                      <Tag s={c.ads.status} />
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
        <Card>
          <h3>My open tasks</h3>
          {mine.length === 0 ? (
            <Empty>No tasks assigned to you</Empty>
          ) : (
            <Table>
              <tbody>
                {mine.slice(0, 5).map(({ c, s }) => (
                  <Tr className="cursor-pointer hover:[&>td]:bg-muted" key={c.id + s.key} onClick={() => ui.open(c.id)}>
                    <Td>
                      <b>{c.name}</b>
                      <div className="text-xs text-muted-foreground">{s.name}</div>
                    </Td>
                    <Td>{fmtDT(s.plannedAt)}</Td>
                    <Td>
                      <Tag s={s.status} />
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          )}
          {can('tasks') && (
            <div className="mt-2">
              <Link className="text-xs" to="/marketing/tasks" style={{ color: 'var(--primary)' }}>
                All my tasks →
              </Link>
            </div>
          )}
        </Card>
        <Card>
          <h3>Plans ending soon</h3>
          {activePlans.length === 0 ? (
            <Empty>No active plans</Empty>
          ) : (
            <Table>
              <tbody>
                {[...activePlans]
                  .sort((a, b) => a.endDate.localeCompare(b.endDate))
                  .map((p) => {
                    const left = Math.ceil((new Date(p.endDate).getTime() - now) / 864e5);
                    return (
                      <Tr className="cursor-pointer hover:[&>td]:bg-muted" key={p.id}>
                        <Td>
                          <Link to={'/marketing/plans/' + p.id}>
                            <b>{name(p.clientId)}</b>
                            <div className="text-xs text-muted-foreground">
                              {p.type} plan{p.type === 'Custom' ? ' (Custom)' : ''}
                            </div>
                          </Link>
                        </Td>
                        <Td>{fmtDate(p.endDate)}</Td>
                        <Td>
                          <Badge tone={left < 15 ? 'warning' : 'muted'}>{left}d left</Badge>
                        </Td>
                      </Tr>
                    );
                  })}
              </tbody>
            </Table>
          )}
        </Card>
      </div>
      {ui.node}
    </div>
  );
}
