import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  CalendarClock,
  Camera,
  ClipboardList,
  FileText,
  Flag,
  Globe,
  Lock,
  Palette,
  Plus,
  Scissors,
  Search,
  Send,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { StageKey, WorkPriority, WorkTask } from '@/features/marketing/types';
import {
  NOT_STARTED,
  STAGE_FLOW,
  canChangeStatus,
  lockReason,
  onTime,
  stepOf,
  taskStateOf,
  waitingOn,
  type TaskState,
} from '@/features/marketing/lib/content';
import { isStageLate, stageDelay } from '@/features/marketing/lib/delay';
import { planLabel } from '@/features/marketing/lib/plans';
import { PRIORITIES, PRIORITY_TONE, canCheckWork, workLate, workOnTime } from '@/features/marketing/lib/workTasks';
import { STAGE_OPTS } from '@/features/marketing/constants';
import { WorkTaskForm } from '@/features/marketing/components/tasks/WorkTaskForm';
import { WorkTaskView } from '@/features/marketing/components/tasks/WorkTaskView';
import { api } from '@/shared/api/index';
import { addDays, durationText, fmtDT, fmtDate, today } from '@/shared/lib/dates';
import { useAll } from '@/shared/hooks/useAll';
import { useAuth } from '@/shared/hooks/auth';
import { useQuery } from '@/shared/hooks/useQuery';
import { cn } from '@/shared/lib/cn';
import { Avatar, Badge, Button, Card, Filters, Input, PageHead, Segmented, Select, StatCard, StatGrid } from '@/shared/ui';

/** Deadline group, used for the counts at the top. */
type Group = 'overdue' | 'today' | 'week' | 'later' | 'waiting' | 'done';
type Col = 'todo' | 'working' | 'changes' | 'submitted' | 'done';

/**
 * One card on the board. Two kinds: a content stage given to someone (Script, Shoot…), or other work
 * added on this page (a task, for a client or general).
 */
type Item = {
  id: string;
  kind: 'content' | 'work';
  title: string;
  label: string;
  icon: LucideIcon;
  clientId?: string;
  code?: string;
  planId?: string;
  stageKey?: StageKey;
  assigneeIds: string[];
  due: string;
  doneAt?: string;
  state: TaskState;
  late: boolean;
  lateBy: number;
  onTime: boolean;
  locked: string | null;
  note?: string;
  next: string;
  priority?: WorkPriority;
  step?: { no: number; total: number; status: string };
  group: Group;
  /** Waiting for the signed-in person to check it (approve / send back) or to solve a problem. */
  toCheck: boolean;
  mine: boolean;
  contentId?: string;
};

const COLS: { id: Col; title: string; hint: string; dot: string }[] = [
  { id: 'todo', title: 'To do', hint: 'Not started. Locked ones are waiting', dot: 'bg-muted-foreground' },
  { id: 'working', title: 'Working', hint: 'Being worked on', dot: 'bg-primary' },
  { id: 'changes', title: 'Changes requested', hint: 'Sent back with a reason', dot: 'bg-danger' },
  { id: 'submitted', title: 'Submitted', hint: 'Waiting to be checked', dot: 'bg-warning' },
  { id: 'done', title: 'Done', hint: 'Finished in the chosen month', dot: 'bg-success' },
];
// A reported problem stays in Working, marked in red.
const colOf = (st: TaskState): Col => (st === 'blocked' ? 'working' : st);

const STAGE_ICON: Record<StageKey, LucideIcon> = { script: FileText, shoot: Camera, edit: Scissors, design: Palette, publish: Send };

/** Build the board's cards from content stages and other work, for the signed-in person. */
function buildItems(input: {
  contents: ReturnType<typeof useAll>['contents'];
  plans: ReturnType<typeof useAll>['plans'];
  work: WorkTask[];
  me: string;
  level: 'admin' | 'lead' | 'team';
  canEditTasks: boolean;
  nameOf: (id: string) => string;
  now: number;
}): Item[] {
  const { contents, plans, work, me, level, canEditTasks, nameOf, now } = input;
  const t = today();
  const weekEnd = addDays(t, 7);
  const groupOf = (done: boolean, locked: boolean, late: boolean, due: string): Group => {
    const day = due.slice(0, 10);
    return done ? 'done' : locked ? 'waiting' : late ? 'overdue' : day <= t ? 'today' : day <= weekEnd ? 'week' : 'later';
  };
  const list: Item[] = [];
  // Content stages given to people.
  for (const c of contents)
    for (const s of c.stages) {
      if (s.status === 'Skipped') continue;
      const locked =
        s.status === NOT_STARTED
          ? lockReason(
              c,
              s,
              plans.find((p) => p.id === c.planId),
            )
          : null;
      const state = taskStateOf(s);
      const late = isStageLate(s, now);
      const mine = s.assigneeIds.includes(me);
      const boss = canChangeStatus(c, me, level);
      list.push({
        id: c.id + s.key,
        kind: 'content',
        title: c.name,
        label: s.name,
        icon: STAGE_ICON[s.key],
        clientId: c.clientId,
        code: c.code,
        planId: c.planId,
        stageKey: s.key,
        assigneeIds: s.assigneeIds,
        due: s.plannedAt,
        doneAt: s.actualAt,
        state,
        late,
        lateBy: late ? stageDelay(s, now) : 0,
        onTime: onTime(s),
        locked,
        note: (state === 'changes' || state === 'blocked') && s.task?.note ? s.task.note : undefined,
        next:
          state === 'todo'
            ? 'Next: Start work'
            : state === 'working'
              ? 'Next: Submit to Team Lead'
              : state === 'submitted'
                ? waitingOn(s)
                : '',
        step: { ...stepOf(s), status: s.status },
        group: groupOf(state === 'done', !!locked, late, s.plannedAt),
        toCheck:
          !mine && boss && ((state === 'submitted' && s.status !== 'Client review' && s.status !== 'Scheduled') || state === 'blocked'),
        mine,
        contentId: c.id,
      });
    }
  // Other work added on this page.
  for (const w of work) {
    const late = workLate(w, now);
    const mine = w.assigneeIds.includes(me);
    const boss = canCheckWork(w, me, level, canEditTasks);
    list.push({
      id: w.id,
      kind: 'work',
      title: w.title,
      label: 'Task',
      icon: ClipboardList,
      clientId: w.clientId,
      assigneeIds: w.assigneeIds,
      due: w.dueAt,
      doneAt: w.doneAt,
      state: w.state,
      late,
      lateBy: late ? now - new Date(w.dueAt).getTime() : 0,
      onTime: workOnTime(w),
      locked: null,
      note: (w.state === 'changes' || w.state === 'blocked') && w.note ? w.note : undefined,
      next:
        w.state === 'todo'
          ? 'Next: Start work'
          : w.state === 'working'
            ? w.check
              ? 'Next: Submit for checking'
              : 'Next: Mark done'
            : w.state === 'submitted'
              ? `Waiting for ${nameOf(w.createdBy)} to check`
              : '',
      priority: w.priority,
      group: groupOf(w.state === 'done', false, late, w.dueAt),
      toCheck: !mine && boss && (w.state === 'submitted' || w.state === 'blocked'),
      mine,
    });
  }
  return list.sort((a, b) => a.due.localeCompare(b.due));
}

export function TasksPage() {
  const { contents, clients, plans, members } = useAll();
  const work = useQuery(() => api.listWorkTasks());
  const { user, role, can } = useAuth();
  const nav = useNavigate();
  const level = role?.level ?? 'team';
  const isLead = level === 'admin' || level === 'lead';
  const [view, setView] = useState<'mine' | 'all'>('mine');
  const [month, setMonth] = useState(today().slice(0, 7));
  const [kind, setKind] = useState<'' | 'content' | 'work'>('');
  const [clientId, setClientId] = useState('');
  const [planId, setPlanId] = useState('');
  const [personId, setPersonId] = useState('');
  const [stageKey, setStageKey] = useState('');
  const [priority, setPriority] = useState('');
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState('');
  const [now] = useState(() => Date.now());

  const me = user?.id ?? '';
  const all = view === 'all' && isLead;
  const canEditTasks = can('tasks', 'edit');
  const nameOf = (id: string) => members.find((m) => m.id === id)?.name ?? 'Unknown';
  const clientOf = (id?: string) => clients.find((x) => x.id === id);

  const items = useMemo(
    () => buildItems({ contents, plans, work: work.data ?? [], me, level, canEditTasks, nameOf, now }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [contents, plans, work.data, me, level, canEditTasks, members, now],
  );

  const matches = (x: Item, ignorePerson = false) => {
    if (kind && x.kind !== kind) return false;
    if (clientId && (clientId === 'none' ? !!x.clientId : x.clientId !== clientId)) return false;
    if (planId && x.planId !== planId) return false;
    if (stageKey && x.stageKey !== stageKey) return false;
    if (priority && x.priority !== priority) return false;
    if (!ignorePerson && all && personId && (personId === 'none' ? x.assigneeIds.length > 0 : !x.assigneeIds.includes(personId)))
      return false;
    // Month: by deadline, or by finish date for completed work. Open overdue work carries over from earlier months.
    const when = (x.group === 'done' ? (x.doneAt ?? x.due) : x.due).slice(0, 7);
    if (month && when !== month && !(x.group === 'overdue' && when < month)) return false;
    const text = `${x.code ?? ''} ${x.title} ${clientOf(x.clientId)?.businessName ?? 'general'} ${x.label}`.toLowerCase();
    return !q || text.includes(q.toLowerCase());
  };

  const shown = items.filter((x) => (all ? true : x.mine || x.toCheck) && matches(x));
  // To check first, then late, then by deadline (done: latest first).
  const column = (id: Col) =>
    shown
      .filter((x) => colOf(x.state) === id)
      .sort((a, b) =>
        id === 'done'
          ? (b.doneAt ?? '').localeCompare(a.doneAt ?? '')
          : Number(b.toCheck) - Number(a.toCheck) || Number(b.late) - Number(a.late) || a.due.localeCompare(b.due),
      );

  const open = shown.filter((x) => x.state !== 'done');
  const done = shown.filter((x) => x.state === 'done');
  const checker = isLead || contents.some((c) => c.managerId === me) || (work.data ?? []).some((w) => w.createdBy === me);
  const stats = {
    open: open.length,
    overdue: open.filter((x) => x.group === 'overdue').length,
    changes: open.filter((x) => x.state === 'changes').length,
    check: shown.filter((x) => x.toCheck).length,
    done: done.length,
    onTime: done.filter((x) => x.onTime).length,
  };

  // Workload per person (All tasks): open and late counts, plus unassigned work.
  const base = items.filter((x) => x.state !== 'done' && x.group !== 'waiting' && matches(x, true));
  const load = {
    rows: members
      .filter((m) => m.active !== false)
      .map((m) => ({
        m,
        open: base.filter((x) => x.assigneeIds.includes(m.id)).length,
        late: base.filter((x) => x.assigneeIds.includes(m.id) && x.group === 'overdue').length,
      }))
      .filter((r) => r.open > 0)
      .sort((a, b) => b.late - a.late || b.open - a.open),
    unassigned: base.filter((x) => x.assigneeIds.length === 0).length,
  };

  const clientPlans = plans.filter((p) => !clientId || clientId === 'none' || p.clientId === clientId);
  const go = (x: Item) => (x.kind === 'work' ? setOpenId(x.id) : nav(`/marketing/content/${x.contentId}?tab=stages&stage=${x.stageKey}`));
  const filtered = !!(kind || clientId || planId || stageKey || priority || q || (all && personId));
  const clear = () => {
    setKind('');
    setClientId('');
    setPlanId('');
    setStageKey('');
    setPriority('');
    setQ('');
    setPersonId('');
  };
  const opened = (work.data ?? []).find((w) => w.id === openId);

  return (
    <div>
      <PageHead
        title="Tasks"
        sub={all ? 'All work across the team, by deadline.' : 'Your work and anything waiting for you to check. Click a card to open it.'}
      >
        {isLead && (
          <Segmented
            value={view}
            onChange={setView}
            options={[
              ['mine', 'My tasks'],
              ['all', 'All tasks'],
            ]}
          />
        )}
        {can('tasks', 'create') && (
          <Button onClick={() => setAdding(true)}>
            <Plus className="size-4" /> Add task
          </Button>
        )}
      </PageHead>

      <StatGrid>
        <StatCard icon="tasks" label="Open tasks" value={stats.open} />
        <StatCard icon="alert" label="Overdue" value={stats.overdue} tone={stats.overdue ? 'danger' : 'default'} />
        {checker && !all ? (
          <StatCard
            icon="check"
            label="To check"
            value={stats.check}
            tone={stats.check ? 'warning' : 'default'}
            hint="submitted work and problems"
          />
        ) : (
          <StatCard icon="edit" label="Changes requested" value={stats.changes} tone={stats.changes ? 'danger' : 'default'} />
        )}
        <StatCard
          icon="check"
          label={month ? 'Done in this month' : 'Done'}
          value={stats.done}
          tone="success"
          hint={stats.done ? `${stats.onTime} on time · ${stats.done - stats.onTime} late` : undefined}
        />
      </StatGrid>

      {all && (load.rows.length > 0 || load.unassigned > 0) && (
        <Card>
          <h3 className="m-0">Workload</h3>
          <p className="mt-1 text-xs text-muted-foreground">Open tasks per person. Click a person to see only their work.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {load.unassigned > 0 && (
              <button
                onClick={() => setPersonId(personId === 'none' ? '' : 'none')}
                className={cn(
                  'flex items-center gap-2 rounded-full border border-warning/50 bg-warning/10 py-1 pr-3 pl-3 text-sm',
                  personId === 'none' && 'ring-2 ring-warning',
                )}
              >
                <b className="text-warning">{load.unassigned}</b> not assigned
              </button>
            )}
            {load.rows.map(({ m, open: n, late }) => (
              <button
                key={m.id}
                onClick={() => setPersonId(personId === m.id ? '' : m.id)}
                className={cn(
                  'flex items-center gap-2 rounded-full border border-border bg-card py-1 pr-3 pl-1 text-sm hover:bg-muted',
                  personId === m.id && 'border-primary ring-2 ring-primary/30',
                )}
              >
                <Avatar name={m.name} sm />
                {m.name}
                <b>{n}</b>
                {late > 0 && <Badge tone="danger">{late} late</Badge>}
              </button>
            ))}
          </div>
        </Card>
      )}

      <Card>
        <Filters className="items-center">
          <div className="relative !min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="w-full pl-8" placeholder="Search task, content or client" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <Select
            className="!w-[150px]"
            value={kind}
            onChange={(e) => {
              const k = e.target.value as typeof kind;
              setKind(k);
              if (k === 'work') {
                setPlanId('');
                setStageKey('');
              }
              if (k === 'content') setPriority('');
            }}
          >
            <option value="">All work</option>
            <option value="content">Content stages</option>
            <option value="work">Other tasks</option>
          </Select>
          <Select
            className="!w-[160px]"
            value={clientId}
            onChange={(e) => {
              setClientId(e.target.value);
              setPlanId('');
            }}
          >
            <option value="">All clients</option>
            {kind !== 'content' && <option value="none">General (no client)</option>}
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.businessName}
              </option>
            ))}
          </Select>
          {kind !== 'work' && (
            <>
              <Select className="!w-[190px]" value={planId} onChange={(e) => setPlanId(e.target.value)}>
                <option value="">All plans</option>
                {clientPlans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {clientId && clientId !== 'none' ? '' : `${clientOf(p.clientId)?.businessName} · `}
                    {planLabel(p)} · {fmtDate(p.startDate)}
                  </option>
                ))}
              </Select>
              <Select className="!w-[140px]" value={stageKey} onChange={(e) => setStageKey(e.target.value)}>
                <option value="">All stages</option>
                {STAGE_OPTS.map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </Select>
            </>
          )}
          {kind !== 'content' && (
            <Select className="!w-[140px]" value={priority} onChange={(e) => setPriority(e.target.value)}>
              <option value="">Any priority</option>
              {PRIORITIES.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </Select>
          )}
          {all && (
            <Select className="!w-[140px]" value={personId} onChange={(e) => setPersonId(e.target.value)}>
              <option value="">Everyone</option>
              <option value="none">Not assigned</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </Select>
          )}
          <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="!w-[165px]" title="Month" />
          {filtered && (
            <Button variant="ghost" size="sm" className="!min-w-0" onClick={clear}>
              <X className="size-4" /> Clear
            </Button>
          )}
        </Filters>

        {/* Kanban board: one column per task state. Click a card to open it. */}
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          {COLS.map((col) => {
            const list = column(col.id);
            return (
              <section key={col.id} className="flex min-h-[420px] flex-col rounded-[14px] border border-border bg-muted/70">
                <header className="border-b border-border px-3.5 py-3">
                  <div className="flex items-center gap-2">
                    <span className={cn('size-2.5 rounded-full', col.dot)} />
                    <h3 className="m-0 text-sm whitespace-nowrap">{col.title}</h3>
                    <span className="ml-auto rounded-full bg-card px-2 py-0.5 text-xs font-semibold text-muted-foreground">
                      {list.length}
                    </span>
                  </div>
                  <p className="mt-0.5 pl-4.5 text-[11px] text-muted-foreground">{col.hint}</p>
                </header>
                <div className="flex max-h-[78vh] flex-col gap-2.5 overflow-y-auto p-2.5">
                  {list.length === 0 ? (
                    <p className="py-8 text-center text-xs text-muted-foreground">No tasks</p>
                  ) : (
                    list.map((x) => (
                      <TaskCard
                        key={x.id}
                        x={x}
                        all={all}
                        client={clientOf(x.clientId)?.businessName}
                        nameOf={nameOf}
                        onOpen={() => go(x)}
                      />
                    ))
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </Card>
      {adding && <WorkTaskForm onClose={() => setAdding(false)} />}
      {opened && <WorkTaskView t={opened} onClose={() => setOpenId('')} />}
    </div>
  );
}

function TaskCard({
  x,
  all,
  client,
  nameOf,
  onOpen,
}: {
  x: Item;
  all: boolean;
  client?: string;
  nameOf: (id: string) => string;
  onOpen: () => void;
}) {
  const Icon = x.icon;
  const done = x.state === 'done';
  const flow = x.stageKey ? STAGE_FLOW[x.stageKey] : [];
  return (
    <button
      onClick={onOpen}
      className="relative w-full shrink-0 rounded-xl border border-border bg-card p-3 pl-3.5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md"
    >
      {/* Accent on the left: to check, late, or other work. */}
      <span
        className={cn(
          'absolute inset-y-0 left-0 w-1 rounded-l-xl',
          x.toCheck ? 'bg-warning' : x.late ? 'bg-danger' : x.kind === 'work' ? 'bg-violet-500' : 'bg-transparent',
        )}
      />

      {/* Kind and the most important badge */}
      <div className="flex items-center gap-1.5">
        <span
          className={cn(
            'flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-[11px] font-semibold',
            x.kind === 'work' ? 'bg-violet-500/12 text-violet-500' : 'bg-primary/10 text-primary',
          )}
        >
          <Icon className="size-3.5" /> {x.label}
        </span>
        {x.priority && x.priority !== 'Normal' && (
          <span className={cn('flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold', PRIORITY_TONE[x.priority])}>
            <Flag className="size-3" /> {x.priority}
          </span>
        )}
        <span className="ml-auto">
          {x.toCheck ? (
            <Badge tone="warning">{x.state === 'blocked' ? 'Problem' : 'To check'}</Badge>
          ) : x.state === 'blocked' ? (
            <Badge tone="danger">Problem</Badge>
          ) : done ? (
            <Badge tone={x.onTime ? 'success' : 'danger'}>{x.onTime ? 'On time' : 'Late'}</Badge>
          ) : null}
        </span>
      </div>

      <div className="mt-2 line-clamp-2 leading-snug font-semibold">{x.title}</div>
      <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
        {x.clientId ? <Building2 className="size-3.5 shrink-0" /> : <Globe className="size-3.5 shrink-0" />}
        <span className="truncate">
          {client ?? 'General work'}
          {x.code ? ` · ${x.code}` : ''}
        </span>
      </div>

      {/* Content stages: where the stage is, as steps. */}
      {x.step && !done && (
        <div className="mt-2.5">
          <div className="flex gap-1">
            {flow.map((st, i) => (
              <span key={st} className={cn('h-1.5 flex-1 rounded-full', i < x.step!.no ? 'bg-primary' : 'bg-muted')} title={st} />
            ))}
          </div>
          <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
            <span>{x.step.status}</span>
            <span>
              Step {x.step.no} of {x.step.total}
            </span>
          </div>
        </div>
      )}

      {x.locked ? (
        <div className="mt-2 flex items-center gap-1 rounded-md bg-muted px-2 py-1 text-[11px] text-muted-foreground">
          <Lock className="size-3 shrink-0" /> {x.locked}
        </div>
      ) : x.note ? (
        <div className="mt-2 line-clamp-2 rounded-md bg-danger/10 px-2 py-1 text-[11px] text-danger">
          <b>{x.state === 'changes' ? 'Changes: ' : 'Problem: '}</b>
          {x.note}
        </div>
      ) : (
        !done && x.next && <div className="mt-2 text-[11px] font-medium text-primary">{x.next}</div>
      )}

      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border pt-2.5">
        <span className={cn('flex min-w-0 items-center gap-1 text-xs', x.late ? 'font-semibold text-danger' : 'text-muted-foreground')}>
          <CalendarClock className="size-3.5 shrink-0" />
          <span className="truncate">{done ? `Done ${fmtDT(x.doneAt)}` : x.late ? `${durationText(x.lateBy)} late` : fmtDT(x.due)}</span>
        </span>
        {x.assigneeIds.length ? (
          <div className="flex shrink-0 items-center -space-x-2" title={x.assigneeIds.map(nameOf).join(', ')}>
            {x.assigneeIds.slice(0, 3).map((id) => (
              <Avatar key={id} name={nameOf(id)} sm />
            ))}
            {x.assigneeIds.length > 3 && (
              <span className="grid size-7 place-items-center rounded-full bg-muted text-[11px] font-semibold ring-2 ring-card">
                +{x.assigneeIds.length - 3}
              </span>
            )}
          </div>
        ) : (
          all && <Badge tone="warning">Not assigned</Badge>
        )}
      </div>
    </button>
  );
}
