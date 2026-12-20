import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarClock, Camera, FileText, Lock, Palette, Scissors, Search, Send, X, type LucideIcon } from 'lucide-react';
import type { Content, Stage, StageKey } from '@/features/marketing/types';
import { DONE, NOT_STARTED, STAGE_ACTIONS, isDone, lockReason, stepOf } from '@/features/marketing/lib/content';
import { isStageLate, stageDelay } from '@/features/marketing/lib/delay';
import { planLabel } from '@/features/marketing/lib/plans';
import { STAGE_OPTS } from '@/features/marketing/constants';
import { addDays, durationText, fmtDT, fmtDate, today } from '@/shared/lib/dates';
import { useAll } from '@/shared/hooks/useAll';
import { useAuth } from '@/shared/hooks/auth';
import { cn } from '@/shared/lib/cn';
import { Avatar, Badge, Button, Card, Filters, Input, PageHead, Segmented, Select, StatCard, StatGrid, Tag } from '@/shared/ui';

type Task = { c: Content; s: Stage; locked: string | null; late: boolean; group: Group };
/** Deadline group, used for the counts at the top. */
type Group = 'overdue' | 'today' | 'week' | 'later' | 'waiting' | 'done';
type Col = 'todo' | 'doing' | 'review' | 'done';

/** Board columns. Each stage step falls in one of them. */
const COLS: { id: Col; title: string; hint: string; dot: string }[] = [
  { id: 'todo', title: 'To do', hint: 'Not started yet', dot: 'bg-muted-foreground' },
  { id: 'doing', title: 'In progress', hint: 'Being worked on', dot: 'bg-primary' },
  { id: 'review', title: 'In review', hint: 'Waiting for team or client approval', dot: 'bg-warning' },
  { id: 'done', title: 'Completed', hint: 'Finished in the chosen month', dot: 'bg-success' },
];
const colOf = (s: Stage): Col =>
  isDone(s)
    ? 'done'
    : s.status === NOT_STARTED
      ? 'todo'
      : ['Team review', 'Client review', 'Files uploaded'].includes(s.status)
        ? 'review'
        : 'doing';

const STAGE_ICON: Record<StageKey, LucideIcon> = { script: FileText, shoot: Camera, edit: Scissors, design: Palette, publish: Send };

/** Steps where the Team Lead must act (approve / check), not the person assigned. */
const REVIEW_STEPS = ['Team review', 'Files uploaded'];

/** What happens next on a stage, as a short line: "Next: Send for team review". */
const nextUp = (s: Stage) => {
  if (s.status === DONE || s.status === 'Skipped') return '';
  const a = STAGE_ACTIONS[s.key].find((x) => x.from === s.status && !x.back);
  if (!a) return '';
  return REVIEW_STEPS.includes(s.status) ? `Waiting for Team Lead: ${a.label}` : `Next: ${a.label}`;
};

export function TasksPage() {
  const { contents, clients, plans, members } = useAll();
  const { user, role } = useAuth();
  const nav = useNavigate();
  const isLead = role?.level === 'admin' || role?.level === 'lead';
  const [view, setView] = useState<'mine' | 'all'>('mine');
  const [month, setMonth] = useState(today().slice(0, 7));
  const [clientId, setClientId] = useState('');
  const [planId, setPlanId] = useState('');
  const [personId, setPersonId] = useState('');
  const [stageKey, setStageKey] = useState('');
  const [q, setQ] = useState('');

  const me = user?.id ?? '';
  const t = today();
  const weekEnd = addDays(t, 7);
  const all = view === 'all' && isLead;
  const nameOf = (id: string) => members.find((m) => m.id === id)?.name ?? 'Unknown';
  const clientOf = (id: string) => clients.find((x) => x.id === id)?.businessName ?? '';

  // Every stage of every content is a task; skipped ones are not.
  const tasks = useMemo(() => {
    const list: Task[] = [];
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
        const late = isStageLate(s);
        const day = s.plannedAt.slice(0, 10);
        const group: Group = isDone(s)
          ? 'done'
          : locked
            ? 'waiting'
            : late
              ? 'overdue'
              : day <= t
                ? 'today'
                : day <= weekEnd
                  ? 'week'
                  : 'later';
        list.push({ c, s, locked, late, group });
      }
    return list.sort((a, b) => a.s.plannedAt.localeCompare(b.s.plannedAt));
  }, [contents, plans, t, weekEnd]);

  const matches = (x: Task) => {
    const { c, s } = x;
    if (clientId && c.clientId !== clientId) return false;
    if (planId && c.planId !== planId) return false;
    if (stageKey && s.key !== stageKey) return false;
    if (all && personId && (personId === 'none' ? s.assigneeIds.length > 0 : !s.assigneeIds.includes(personId))) return false;
    // Month: by deadline, or by finish date for completed work. Open overdue work carries over from earlier months.
    const when = (x.group === 'done' ? (s.actualAt ?? s.plannedAt) : s.plannedAt).slice(0, 7);
    if (month && when !== month && !(x.group === 'overdue' && when < month)) return false;
    const text = `${c.code} ${c.name} ${clientOf(c.clientId)} ${s.name}`.toLowerCase();
    return !q || text.includes(q.toLowerCase());
  };

  const mine = (x: Task) => x.s.assigneeIds.includes(me);
  // In My tasks a Team Lead also gets everything waiting for their review.
  const forMe = (x: Task) => mine(x) || (isLead && !isDone(x.s) && REVIEW_STEPS.includes(x.s.status));
  const shown = tasks.filter((x) => (all ? true : forMe(x)) && matches(x));
  // Overdue cards first, then by deadline (completed: latest first).
  const column = (id: Col) =>
    shown
      .filter((x) => colOf(x.s) === id)
      .sort((a, b) =>
        id === 'done'
          ? (b.s.actualAt ?? '').localeCompare(a.s.actualAt ?? '')
          : Number(b.late) - Number(a.late) || a.s.plannedAt.localeCompare(b.s.plannedAt),
      );

  const open = shown.filter((x) => !isDone(x.s));
  const stats = {
    open: open.length,
    overdue: open.filter((x) => x.group === 'overdue').length,
    week: open.filter((x) => x.group === 'today' || x.group === 'week').length,
    done: shown.filter((x) => x.group === 'done').length,
  };

  // Workload per person (All tasks): open and overdue counts, plus unassigned work.
  const load = useMemo(() => {
    const base = tasks.filter((x) => !isDone(x.s) && matches({ ...x }) && x.group !== 'waiting');
    const rows = members
      .filter((m) => m.active !== false)
      .map((m) => ({
        m,
        open: base.filter((x) => x.s.assigneeIds.includes(m.id)).length,
        late: base.filter((x) => x.s.assigneeIds.includes(m.id) && x.group === 'overdue').length,
      }))
      .filter((r) => r.open > 0)
      .sort((a, b) => b.late - a.late || b.open - a.open);
    return { rows, unassigned: base.filter((x) => x.s.assigneeIds.length === 0).length };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks, members, month, clientId, planId, stageKey, q]);

  const clientPlans = plans.filter((p) => !clientId || p.clientId === clientId);
  const go = (x: Task) => nav(`/marketing/content/${x.c.id}?tab=stages&stage=${x.s.key}`);
  const filtered = !!(clientId || planId || stageKey || q || (all && personId));
  const clear = () => {
    setClientId('');
    setPlanId('');
    setStageKey('');
    setQ('');
    setPersonId('');
  };

  return (
    <div>
      <PageHead
        title="Tasks"
        sub={
          all ? 'All work across the team, by deadline.' : 'Work assigned to you, earliest deadline first. Click a task to open its stage.'
        }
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
      </PageHead>

      <StatGrid>
        <StatCard icon="tasks" label="Open tasks" value={stats.open} />
        <StatCard icon="alert" label="Overdue" value={stats.overdue} tone={stats.overdue ? 'danger' : 'default'} />
        <StatCard icon="clock" label="Due in the next 7 days" value={stats.week} />
        <StatCard icon="check" label={month ? 'Completed in this month' : 'Completed'} value={stats.done} tone="success" />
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

      {/* Filters and the board sit on one white card, like the Plans page. */}
      <Card>
        <Filters className="items-center">
          <div className="relative !min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="w-full pl-8" placeholder="Search content, client or stage" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <Select
            className="!w-[160px]"
            value={clientId}
            onChange={(e) => {
              setClientId(e.target.value);
              setPlanId('');
            }}
          >
            <option value="">All clients</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.businessName}
              </option>
            ))}
          </Select>
          <Select className="!w-[200px]" value={planId} onChange={(e) => setPlanId(e.target.value)}>
            <option value="">All plans</option>
            {clientPlans.map((p) => (
              <option key={p.id} value={p.id}>
                {clientId ? '' : `${clientOf(p.clientId)} · `}
                {planLabel(p)} · {fmtDate(p.startDate)}
              </option>
            ))}
          </Select>
          <Select className="!w-[150px]" value={stageKey} onChange={(e) => setStageKey(e.target.value)}>
            <option value="">All stages</option>
            {STAGE_OPTS.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </Select>
          {all && (
            <Select className="!w-[150px]" value={personId} onChange={(e) => setPersonId(e.target.value)}>
              <option value="">Everyone</option>
              <option value="none">Not assigned</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </Select>
          )}
          <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="!w-[170px]" title="Month" />
          {filtered && (
            <Button variant="ghost" size="sm" className="!min-w-0" onClick={clear}>
              <X className="size-4" /> Clear
            </Button>
          )}
        </Filters>

        {/* Kanban board: one column per progress state. Click a card to open its stage. */}
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {COLS.map((col) => {
            const list = column(col.id);
            return (
              <section key={col.id} className="flex min-h-[200px] flex-col rounded-[14px] border border-border bg-muted/70">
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
                <div className="grid max-h-[68vh] content-start gap-2.5 overflow-y-auto p-2.5">
                  {list.length === 0 ? (
                    <p className="py-8 text-center text-xs text-muted-foreground">No tasks</p>
                  ) : (
                    list.map((x) => (
                      <TaskCard
                        key={x.c.id + x.s.key}
                        x={x}
                        all={all}
                        review={isLead && !all && REVIEW_STEPS.includes(x.s.status) && !isDone(x.s)}
                        client={clientOf(x.c.clientId)}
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
    </div>
  );
}

function TaskCard({
  x,
  all,
  review,
  client,
  nameOf,
  onOpen,
}: {
  x: Task;
  all: boolean;
  review: boolean;
  client: string;
  nameOf: (id: string) => string;
  onOpen: () => void;
}) {
  const { c, s } = x;
  const step = stepOf(s);
  const done = isDone(s);
  const Icon = STAGE_ICON[s.key];
  return (
    <button
      onClick={onOpen}
      className={cn(
        'w-full rounded-xl border border-border bg-card p-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md',
        x.late && 'border-l-4 border-l-danger',
        review && 'border-l-4 border-l-warning',
      )}
    >
      <div className="flex items-center gap-2">
        <span className="grid size-6 place-items-center rounded-md bg-primary/10 text-primary">
          <Icon className="size-3.5" />
        </span>
        <span className="text-xs font-semibold">{s.name}</span>
        <span className="ml-auto">
          {x.late ? (
            <Badge tone="danger">{durationText(stageDelay(s))} late</Badge>
          ) : review ? (
            <Badge tone="warning">Your review</Badge>
          ) : null}
        </span>
      </div>
      <div className="mt-2 line-clamp-2 font-medium">{c.name}</div>
      <div className="truncate text-xs text-muted-foreground">
        {c.code} · {client}
      </div>

      <div className="mt-2.5 flex items-center gap-2">
        <Tag s={s.status} />
        {!done && (
          <div className="flex flex-1 items-center gap-1.5">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary" style={{ width: `${((step.no - 1) / (step.total - 1)) * 100}%` }} />
            </div>
            <span className="text-[11px] text-muted-foreground">
              {step.no}/{step.total}
            </span>
          </div>
        )}
      </div>

      {x.locked ? (
        <div className="mt-2 flex items-center gap-1 text-[11px] text-muted-foreground">
          <Lock className="size-3 shrink-0" /> {x.locked}
        </div>
      ) : (
        !done && nextUp(s) && <div className="mt-2 text-[11px] text-primary">{nextUp(s)}</div>
      )}

      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border pt-2.5">
        <span className={cn('flex items-center gap-1 text-xs', x.late ? 'text-danger' : 'text-muted-foreground')}>
          <CalendarClock className="size-3.5" />
          {done ? `Done ${fmtDT(s.actualAt)}` : fmtDT(s.plannedAt)}
        </span>
        {s.assigneeIds.length ? (
          <div className="flex -space-x-2" title={s.assigneeIds.map(nameOf).join(', ')}>
            {s.assigneeIds.slice(0, 3).map((id) => (
              <Avatar key={id} name={nameOf(id)} sm />
            ))}
          </div>
        ) : (
          all && <Badge tone="warning">Not assigned</Badge>
        )}
      </div>
    </button>
  );
}
