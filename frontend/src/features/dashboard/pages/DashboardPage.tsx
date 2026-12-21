import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ClipboardList,
  Camera,
  ChevronRight,
  CircleCheck,
  Clock,
  FileText,
  Hourglass,
  IndianRupee,
  Lock,
  Megaphone,
  Palette,
  Plus,
  Receipt,
  Scissors,
  Send,
  UserCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { clientActive } from '@/features/clients/lib/clientStatus';
import { invBalance, invStatus } from '@/features/finance/lib/invoiceStatus';
import { DONE, TASK_LABEL, TASK_TONE, isDone, postingStatus, taskStateOf } from '@/features/marketing/lib/content';
import { isStageLate, lateStages, stageDelay } from '@/features/marketing/lib/delay';
import { adsTotals, advanceReceived, paidOf, adsUsed } from '@/features/marketing/lib/payments';
import { planLabel, planStatus } from '@/features/marketing/lib/plans';
import { workLate } from '@/features/marketing/lib/workTasks';
import type { Content, Stage, StageKey } from '@/features/marketing/types';
import { useContentUI } from '@/features/marketing';
import { api } from '@/shared/api/index';
import { durationText, fmtDT, fmtDate, today } from '@/shared/lib/dates';
import { money } from '@/shared/lib/format';
import { cn } from '@/shared/lib/cn';
import { useAll } from '@/shared/hooks/useAll';
import { useAuth } from '@/shared/hooks/auth';
import { useQuery } from '@/shared/hooks/useQuery';
import { Avatar, Badge, Bar, Button, Card, PageHead, StatCard, StatGrid, Tag } from '@/shared/ui';
import { PipelineBoard } from '../components/PipelineBoard';

const STAGE_ICON: Record<StageKey, LucideIcon> = { script: FileText, shoot: Camera, edit: Scissors, design: Palette, publish: Send };
const SUBMITTED = (s: Stage) => taskStateOf(s) === 'submitted';
const DAY = 864e5;

/**
 * Home page. Everyone sees today's work and their own tasks; leads and admin also see what needs attention,
 * the pipeline, ads and plans; Admin and Finance see this month's money.
 */
export function DashboardPage() {
  const { clients, plans, contents, members, loaded } = useAll();
  const { user, can, role } = useAuth();
  const ui = useContentUI();
  const nav = useNavigate();
  const money_ = can('billing');
  const invs = useQuery(() => (money_ ? api.listInvoices() : Promise.resolve([])));
  const exps = useQuery(() => (can('expenses') ? api.listExpenses() : Promise.resolve([])));
  const workQ = useQuery(() => api.listWorkTasks());
  const acts = useQuery(() => (can('activity') ? api.listActivity() : Promise.resolve([])));
  if (!loaded || !user) return null;

  const now = Date.now();
  const t = today();
  const month = t.slice(0, 7);
  const overview = role?.level !== 'team';
  const clientName = (id: string) => clients.find((c) => c.id === id)?.businessName ?? '';
  const person = (id: string) => members.find((m) => m.id === id)?.name ?? '';

  // Content and stages
  const activePlans = plans.filter((p) => planStatus(p) === 'Active');
  const open = contents.filter((c) => postingStatus(c) !== 'Posted');
  const postedThisMonth = contents.filter((c) => postingStatus(c) === 'Posted' && c.publish.scheduledAt.startsWith(month));
  const lateRows = contents
    .flatMap((c) => lateStages(c, now).map((s) => ({ c, s })))
    .sort((a, b) => stageDelay(b.s, now) - stageDelay(a.s, now));
  const allSteps = contents.flatMap((c) => c.stages.map((s) => ({ c, s })));
  // Submitted to the Team Lead (not yet with the client) or a problem reported by the worker.
  const leadWaiting = allSteps.filter(
    ({ s }) => (SUBMITTED(s) && !['Client review', 'Scheduled'].includes(s.status)) || taskStateOf(s) === 'blocked',
  );
  const clientWaiting = allSteps.filter(({ s }) => s.status === 'Client review');
  const noAdvance = activePlans.filter((p) => !advanceReceived(p));
  const endingSoon = activePlans
    .map((p) => ({ p, left: Math.ceil((new Date(p.endDate).getTime() - now) / DAY) }))
    .filter((x) => x.left <= 15)
    .sort((a, b) => a.left - b.left);

  // Today: posts going out and shoots happening
  const todayItems = [
    ...contents
      .filter((c) => c.publish.scheduledAt.slice(0, 10) === t)
      .map((c) => ({ c, at: c.publish.scheduledAt, what: 'Post', icon: Send, status: postingStatus(c) })),
    ...allSteps
      .filter(({ s }) => s.key === 'shoot' && !isDone(s) && s.plannedAt.slice(0, 10) === t)
      .map(({ c, s }) => ({ c, at: s.plannedAt, what: 'Shoot', icon: Camera, status: s.status })),
  ].sort((a, b) => a.at.localeCompare(b.at));

  // My tasks
  const mine = allSteps.filter(({ s }) => s.assigneeIds.includes(user.id));
  const myOpen = mine.filter(({ s }) => !isDone(s)).sort((a, b) => a.s.plannedAt.localeCompare(b.s.plannedAt));
  // Other work from the Tasks page, given to me.
  const myWork = (workQ.data ?? []).filter((w) => w.assigneeIds.includes(user.id));
  const myWorkOpen = myWork.filter((w) => w.state !== 'done').sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  const wn = (st: string[]) => myWorkOpen.filter((w) => st.includes(w.state)).length;
  const myCount = {
    todo: myOpen.filter(({ s }) => taskStateOf(s) === 'todo').length + wn(['todo']),
    doing: myOpen.filter(({ s }) => ['working', 'blocked'].includes(taskStateOf(s))).length + wn(['working', 'blocked']),
    changes: myOpen.filter(({ s }) => taskStateOf(s) === 'changes').length + wn(['changes']),
    review: myOpen.filter(({ s }) => SUBMITTED(s)).length + wn(['submitted']),
    late: myOpen.filter(({ s }) => isStageLate(s, now)).length + myWorkOpen.filter((w) => workLate(w, now)).length,
    done:
      mine.filter(({ s }) => s.status === DONE && (s.actualAt ?? s.plannedAt ?? '').startsWith(month)).length +
      myWork.filter((w) => w.state === 'done' && (w.doneAt ?? '').startsWith(month)).length,
    dueToday: myOpen.filter(({ s }) => s.plannedAt.slice(0, 10) === t).length + myWorkOpen.filter((w) => w.dueAt.slice(0, 10) === t).length,
    open: myOpen.length + myWorkOpen.length,
  };

  // Money this month
  const invList = invs.data ?? [];
  const receivedMonth = invList
    .flatMap((i) => i.payments)
    .filter((p) => p.date.startsWith(month))
    .reduce((s, p) => s + p.amount, 0);
  const outstanding = invList.reduce((s, i) => s + invBalance(i), 0);
  const overdue = invList.filter((i) => invStatus(i) === 'Overdue');
  const spentMonth = (exps.data ?? []).filter((e) => e.date.startsWith(month)).reduce((s, e) => s + e.amount, 0);

  // Ads and leads
  const adsOn = contents.filter((c) => c.ads.enabled || (c.ads.runs ?? []).length);
  const running = contents.filter((c) => c.ads.enabled && c.ads.status === 'Running');
  const adsPaid = activePlans.reduce((s, p) => s + paidOf(p, 'ads'), 0);
  const adsGiven = activePlans.reduce((s, p) => s + adsUsed(contents, p.id), 0);
  const leadTotals = adsOn.reduce(
    (s, c) => {
      const tt = adsTotals(c);
      return { leads: s.leads + tt.leads, converted: s.converted + tt.converted, spent: s.spent + tt.spent };
    },
    { leads: 0, converted: 0, spent: 0 },
  );

  // Needs attention: only rows with something in them
  const attention: { icon: LucideIcon; tone: 'danger' | 'warning' | 'primary'; label: string; hint: string; n: number; to: string }[] = [
    {
      icon: AlertTriangle,
      tone: 'danger' as const,
      label: 'Delayed work',
      hint: 'Stages past their deadline',
      n: lateRows.length,
      to: '/marketing/tasks',
    },
    {
      icon: Lock,
      tone: 'warning' as const,
      label: 'Waiting for advance',
      hint: 'Running plans where work is locked until the advance is paid',
      n: noAdvance.length,
      to: noAdvance[0] ? `/marketing/plans/${noAdvance[0].id}` : '/marketing/plans',
    },
    {
      icon: UserCheck,
      tone: 'primary' as const,
      label: 'Work to check',
      hint: 'Submitted by the team, or a problem reported',
      n: leadWaiting.length,
      to: '/marketing/tasks',
    },
    {
      icon: Hourglass,
      tone: 'primary' as const,
      label: 'Waiting on client',
      hint: 'Sent for client approval',
      n: clientWaiting.length,
      to: '/marketing/tasks',
    },
    ...(money_
      ? [
          {
            icon: Receipt,
            tone: 'danger' as const,
            label: 'Overdue invoices',
            hint: `${money(overdue.reduce((s, i) => s + invBalance(i), 0))} past the due date`,
            n: overdue.length,
            to: '/billing',
          },
        ]
      : []),
    {
      icon: Clock,
      tone: 'warning' as const,
      label: 'Plans ending in 15 days',
      hint: 'Talk to the client about renewal',
      n: endingSoon.length,
      to: '/marketing/plans',
    },
  ].filter((a) => a.n > 0);

  return (
    <div>
      <PageHead
        title={`Hello, ${user.name}`}
        sub={new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
      >
        {can('content', 'create') && (
          <Button onClick={() => ui.add()}>
            <Plus className="size-4" /> Add content
          </Button>
        )}
      </PageHead>

      {overview ? (
        <StatGrid>
          <StatCard
            label="Active clients"
            icon="clients"
            value={clients.filter((c) => clientActive(c)).length}
            hint={`${clients.length} in total`}
          />
          <StatCard label="Plans running" icon="plans" value={activePlans.length} hint={`${endingSoon.length} ending in 15 days`} />
          <StatCard label="Content in progress" icon="content" value={open.length} hint={`${postedThisMonth.length} posted this month`} />
          <StatCard
            label="Delayed"
            icon="alert"
            tone={lateRows.length ? 'danger' : 'default'}
            value={lateRows.length}
            hint="stages past deadline"
          />
        </StatGrid>
      ) : (
        <StatGrid>
          <StatCard label="My open tasks" icon="tasks" value={myCount.open} />
          <StatCard label="Due today" icon="calendar" tone={myCount.dueToday ? 'warning' : 'default'} value={myCount.dueToday} />
          <StatCard label="Late" icon="alert" tone={myCount.late ? 'danger' : 'default'} value={myCount.late} />
          <StatCard label="Completed this month" icon="check" tone="success" value={myCount.done} />
        </StatGrid>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[1fr_380px]">
        {overview ? (
          <Section title="Needs attention" icon={AlertTriangle}>
            {attention.length === 0 ? (
              <AllClear text="Nothing needs attention right now." />
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {attention.map((a) => (
                  <Link key={a.label} to={a.to} className="group flex items-center gap-3 rounded-xl bg-muted/70 p-3 hover:bg-muted">
                    <span
                      className={cn(
                        'grid size-10 shrink-0 place-items-center rounded-lg',
                        a.tone === 'danger' && 'bg-danger/15 text-danger',
                        a.tone === 'warning' && 'bg-warning/15 text-warning',
                        a.tone === 'primary' && 'bg-primary/15 text-primary',
                      )}
                    >
                      <a.icon className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">{a.label}</span>
                      <span className="block truncate text-xs text-muted-foreground">{a.hint}</span>
                    </span>
                    <b className="text-xl">{a.n}</b>
                    <ChevronRight className="size-4 text-muted-foreground group-hover:text-foreground" />
                  </Link>
                ))}
              </div>
            )}
          </Section>
        ) : (
          <MyTasks />
        )}

        <Section title="Today" icon={Clock} link={can('calendar') ? { to: '/marketing/calendar', label: 'Calendar' } : undefined}>
          {todayItems.length === 0 ? (
            <AllClear text="No posts or shoots today." />
          ) : (
            <ul className="m-0 grid list-none gap-1.5 p-0">
              {todayItems.slice(0, 6).map(({ c, at, what, icon: I, status }) => (
                <li key={what + c.id}>
                  <button onClick={() => ui.open(c.id)} className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-muted">
                    <span className="w-12 shrink-0 text-xs font-semibold text-muted-foreground">{at.slice(11, 16)}</span>
                    <I className="size-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{c.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {what} · {clientName(c.clientId)}
                      </span>
                    </span>
                    <Tag s={status} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>

      {money_ && (
        <Section title="Money this month" icon={IndianRupee} link={{ to: '/billing', label: 'Billing' }}>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
            <Tile label="Received" value={money(receivedMonth)} tone="success" />
            <Tile label="Expenses" value={money(spentMonth)} />
            <Tile label="Profit" value={money(receivedMonth - spentMonth)} tone={receivedMonth - spentMonth >= 0 ? 'success' : 'danger'} />
            <Tile label="Outstanding" value={money(outstanding)} tone="warning" hint="all invoices" />
            <Tile
              label="Overdue"
              value={money(overdue.reduce((s, i) => s + invBalance(i), 0))}
              tone={overdue.length ? 'danger' : undefined}
              hint={`${overdue.length} invoice${overdue.length === 1 ? '' : 's'}`}
            />
          </div>
        </Section>
      )}

      {overview && <PipelineBoard plans={activePlans} contents={contents} clients={clients} now={now} />}

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="grid min-w-0 content-start gap-4 [&>*]:!mb-0">
          {overview && <MyTasks />}
          {(overview || can('ads')) && (
            <Section
              title="Meta Ads & leads"
              icon={Megaphone}
              link={can('ads') ? { to: '/marketing/ads', label: 'Ads & Leads' } : undefined}
            >
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Tile label="Ads running" value={running.length} />
                <Tile label="Leads" value={leadTotals.leads} />
                <Tile
                  label="Converted"
                  value={leadTotals.converted}
                  tone="success"
                  hint={leadTotals.leads ? `${Math.round((leadTotals.converted / leadTotals.leads) * 100)}%` : undefined}
                />
                <Tile label="Spent on Meta" value={money(leadTotals.spent)} />
              </div>
              <div className="mt-3 rounded-xl bg-muted/70 p-3">
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">Ads money on running plans</span>
                  <span>
                    <b>{money(adsGiven)}</b> given to ads of {money(adsPaid)} paid
                  </span>
                </div>
                <Bar done={adsGiven} total={adsPaid} />
              </div>
            </Section>
          )}
          {can('activity') && (
            <Section title="Recent activity" icon={Users} link={{ to: '/activity', label: 'Activity Log' }}>
              <ul className="m-0 grid list-none gap-2.5 p-0">
                {[...(acts.data ?? [])]
                  .sort((a, b) => b.at.localeCompare(a.at))
                  .slice(0, 6)
                  .map((a) => (
                    <li key={a.id} className="flex items-start gap-3">
                      <Avatar name={person(a.userId) || '?'} sm />
                      <span className="min-w-0 flex-1 text-sm">
                        <b>{person(a.userId) || 'Someone'}</b> · {a.action}
                        <span className="block truncate text-xs text-muted-foreground">{a.detail}</span>
                      </span>
                      <span className="shrink-0 text-xs text-muted-foreground">{fmtDT(a.at)}</span>
                    </li>
                  ))}
              </ul>
            </Section>
          )}
        </div>
        <div className="grid min-w-0 content-start gap-4 [&>*]:!mb-0">
          {overview && (
            <Section title="Delayed work" icon={AlertTriangle} link={{ to: '/marketing/tasks', label: 'Tasks' }}>
              {lateRows.length === 0 ? (
                <AllClear text="Everything is on time." />
              ) : (
                <ul className="m-0 grid list-none gap-1.5 p-0">
                  {lateRows.slice(0, 5).map(({ c, s }) => (
                    <StepRow key={c.id + s.key} c={c} s={s} onOpen={() => ui.open(c.id)}>
                      <Badge tone="danger">{durationText(stageDelay(s, now))} late</Badge>
                      <span className={cn('max-w-[180px] truncate text-xs', s.delayReason ? 'text-muted-foreground' : 'text-danger')}>
                        {s.delayReason || 'No reason entered'}
                      </span>
                    </StepRow>
                  ))}
                </ul>
              )}
            </Section>
          )}
          {overview && (
            <Section title="Plans ending soon" icon={Clock} link={{ to: '/marketing/plans', label: 'Plans' }}>
              {endingSoon.length === 0 ? (
                <AllClear text="No plans end in the next 15 days." />
              ) : (
                <ul className="m-0 grid list-none gap-1.5 p-0">
                  {endingSoon.slice(0, 5).map(({ p, left }) => (
                    <li key={p.id}>
                      <button
                        onClick={() => nav(`/marketing/plans/${p.id}`)}
                        className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-muted"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{clientName(p.clientId)}</span>
                          <span className="block text-xs text-muted-foreground">
                            {planLabel(p)} · ends {fmtDate(p.endDate)}
                          </span>
                        </span>
                        <Badge tone={left <= 5 ? 'danger' : 'warning'}>{left <= 0 ? 'Ends today' : `${left}d left`}</Badge>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          )}
        </div>
      </div>
      {ui.node}
    </div>
  );

  /** The signed-in person's work: counts by board column and the next few steps by deadline. */
  function MyTasks() {
    return (
      <Section title="My tasks" icon={CircleCheck} link={can('tasks') ? { to: '/marketing/tasks', label: 'All tasks' } : undefined}>
        <div className="grid grid-cols-4 gap-2">
          <Tile label="To do" value={myCount.todo} />
          <Tile label="Working" value={myCount.doing} tone="primary" />
          <Tile label="Changes requested" value={myCount.changes} tone={myCount.changes ? 'danger' : undefined} />
          <Tile label="Submitted" value={myCount.review} tone="warning" />
        </div>
        {myCount.open === 0 ? (
          <AllClear text="No open tasks. Nice work." />
        ) : (
          <>
            <ul className="m-0 mt-3 grid list-none gap-1.5 p-0">
              {myOpen.slice(0, 5).map(({ c, s }) => (
                <StepRow key={c.id + s.key} c={c} s={s} onOpen={() => ui.open(c.id)}>
                  <span className={cn('text-xs', isStageLate(s, now) ? 'font-semibold text-danger' : 'text-muted-foreground')}>
                    {s.plannedAt ? fmtDT(s.plannedAt) : 'No deadline'}
                  </span>
                  <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap', TASK_TONE[taskStateOf(s)])}>
                    {TASK_LABEL[taskStateOf(s)]}
                  </span>
                </StepRow>
              ))}
            </ul>
            {/* Other work, below the content stages. */}
            {myWorkOpen.length > 0 && (
              <ul className="m-0 mt-1.5 grid list-none gap-1.5 border-t border-border p-0 pt-1.5">
                {myWorkOpen.slice(0, 4).map((w) => (
                  <li key={w.id}>
                    <button
                      onClick={() => nav('/marketing/tasks')}
                      className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-muted"
                    >
                      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-violet-500/12 text-violet-500">
                        <ClipboardList className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{w.title}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          Task · {w.clientId ? clientName(w.clientId) : 'General work'}
                        </span>
                      </span>
                      <span className={cn('text-xs', workLate(w, now) ? 'font-semibold text-danger' : 'text-muted-foreground')}>
                        {fmtDT(w.dueAt)}
                      </span>
                      <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap', TASK_TONE[w.state])}>
                        {TASK_LABEL[w.state]}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </Section>
    );
  }

  function StepRow({ c, s, onOpen, children }: { c: Content; s: Stage; onOpen: () => void; children: ReactNode }) {
    const I = STAGE_ICON[s.key];
    return (
      <li>
        <button onClick={onOpen} className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-muted">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
            <I className="size-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{c.name}</span>
            <span className="block truncate text-xs text-muted-foreground">
              {s.name} · {clientName(c.clientId)}
            </span>
          </span>
          {children}
        </button>
      </li>
    );
  }
}

function Section({
  title,
  icon: I,
  link,
  children,
}: {
  title: string;
  icon: LucideIcon;
  link?: { to: string; label: string };
  children: ReactNode;
}) {
  return (
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="m-0 flex items-center gap-2">
          <I className="size-4 text-muted-foreground" /> {title}
        </h3>
        {link && (
          <Link to={link.to} className="flex items-center gap-0.5 text-xs text-primary">
            {link.label} <ChevronRight className="size-3.5" />
          </Link>
        )}
      </div>
      {children}
    </Card>
  );
}

function Tile({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  tone?: 'success' | 'warning' | 'danger' | 'primary';
}) {
  return (
    <div className="rounded-xl bg-muted/70 p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div
        className={cn(
          'mt-0.5 text-xl font-bold',
          tone === 'success' && 'text-success',
          tone === 'warning' && 'text-warning',
          tone === 'danger' && 'text-danger',
          tone === 'primary' && 'text-primary',
        )}
      >
        {value}
      </div>
      {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

function AllClear({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-2 rounded-xl bg-muted/70 p-4 text-sm text-muted-foreground">
      <CircleCheck className="size-4 text-success" /> {text}
    </div>
  );
}
