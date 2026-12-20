import { cn } from '@/shared/lib/cn';
import { useMemo, useState } from 'react';
import { Content, Weekday } from '@/features/marketing/types';
import { FORMAT_LABEL, plannedOn } from '@/features/marketing/lib/content';
import { STAGE_OPTS } from '@/features/marketing/constants';
import { currentStage, isDelayed } from '@/features/marketing/lib/delay';
import { fmtDT, toDay, today } from '@/shared/lib/dates';
import { useAll } from '@/shared/hooks/useAll';
import { useAuth } from '@/shared/hooks/auth';
import { useContentUI } from '@/features/marketing/components/content/useContentUI';
import { Badge, Button, Card, Empty, Filters, Icon, Input, Segmented, Select, Tag } from '@/shared/ui';

export const WD: Weekday[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const wdOf = (d: Date): Weekday => WD[(d.getDay() + 6) % 7];

interface Props {
  lockClientId?: string;
  lockPlanId?: string;
  initialClientId?: string;
  initialPlanId?: string;
  initialOpen?: string | null;
}

const CHIP_BASE =
  'flex cursor-pointer items-center gap-1.5 overflow-hidden text-ellipsis whitespace-nowrap rounded-[7px] border-[1.5px] px-[7px] py-[3px] text-xs font-bold text-white [&_svg]:size-3 [&_svg]:shrink-0 [&_svg]:stroke-[2.4] [&>span]:overflow-hidden [&>span]:text-ellipsis';
const CHIP_KIND = { video: 'bg-video', post: 'bg-post' } as const;
const CHIP_STATE = {
  late: 'border-danger shadow-[0_0_8px_#ef444466]',
  ok: 'border-success',
  posted: 'border-transparent opacity-60',
} as const;
const chipClass = (kind: string, state: keyof typeof CHIP_STATE, extra = '') =>
  cn(CHIP_BASE, CHIP_KIND[kind as keyof typeof CHIP_KIND] ?? 'bg-post', CHIP_STATE[state], extra);

export function CalendarView({ lockClientId, lockPlanId, initialClientId, initialPlanId }: Props) {
  const { clients, plans, contents, members } = useAll();
  const { can } = useAuth();
  const ui = useContentUI();
  const [anchor, setAnchor] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d;
  });
  const [view, setView] = useState<'month' | 'week' | 'day'>('month');
  const [clientId, setClientId] = useState(lockClientId ?? initialClientId ?? '');
  const [planId, setPlanId] = useState(lockPlanId ?? initialPlanId ?? '');
  const [cat, setCat] = useState('');
  const [stage, setStage] = useState('');
  const [status, setStatus] = useState('');
  const [who, setWho] = useState('');
  const [adsOnly, setAdsOnly] = useState(false);
  const [q, setQ] = useState('');

  const planOpts = plans.filter((p) => !clientId || p.clientId === clientId);
  const plan = plans.find((p) => p.id === planId);
  const byId = (id: string) => clients.find((c) => c.id === id);

  const filtered = useMemo(
    () =>
      contents.filter(
        (c) =>
          (!clientId || c.clientId === clientId) &&
          (!planId || c.planId === planId) &&
          (!cat || c.format === cat) &&
          (!stage || currentStage(c).key === stage) &&
          (!who || c.managerId === who || c.stages.some((s) => s.assigneeIds.includes(who))) &&
          (!adsOnly || c.ads.enabled) &&
          (!q || c.name.toLowerCase().includes(q.toLowerCase())) &&
          (!status || (status === 'delayed' ? isDelayed(c) : c.publish.status === status)),
      ),
    [contents, clientId, planId, cat, stage, who, adsOnly, q, status],
  );

  const byDay = useMemo(() => {
    const m = new Map<string, Content[]>();
    for (const c of filtered) {
      const k = c.publish.scheduledAt.slice(0, 10);
      (m.get(k) ?? m.set(k, []).get(k)!).push(c);
    }
    for (const v of m.values()) v.sort((a, b) => a.publish.scheduledAt.localeCompare(b.publish.scheduledAt));
    return m;
  }, [filtered]);

  // grid days
  const days: { d: Date; out: boolean }[] = [];
  if (view === 'month') {
    const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
    const lead = (first.getDay() + 6) % 7;
    const dim = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0).getDate();
    const total = Math.ceil((lead + dim) / 7) * 7;
    for (let i = 0; i < total; i++) {
      const d = new Date(first);
      d.setDate(1 - lead + i);
      days.push({ d, out: d.getMonth() !== anchor.getMonth() });
    }
  } else if (view === 'week') {
    const s = new Date(anchor);
    s.setDate(s.getDate() - ((s.getDay() + 6) % 7));
    for (let i = 0; i < 7; i++) {
      const d = new Date(s);
      d.setDate(s.getDate() + i);
      days.push({ d, out: false });
    }
  }
  const shift = (n: number) => {
    const d = new Date(anchor);
    if (view === 'day') d.setDate(d.getDate() + n);
    else if (view === 'week') d.setDate(d.getDate() + 7 * n);
    else d.setMonth(d.getMonth() + n, 1);
    setAnchor(d);
  };
  const t = today();
  const dayKey = toDay(anchor);
  const title =
    view === 'day'
      ? `${dayKey === t ? 'Today · ' : ''}${anchor.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })}`
      : view === 'week'
        ? `${days[0]?.d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} – ${days[6]?.d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`
        : anchor.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  // Today view: everything due on the day, plus (when it is today) delayed work carried over from earlier days.
  const dueToday = view === 'day' ? filtered.filter((c) => plannedOn(c, dayKey).length > 0) : [];
  const carried =
    view === 'day' && dayKey === t ? filtered.filter((c) => !dueToday.includes(c) && isDelayed(c) && c.publish.status !== 'Posted') : [];

  const chip = (c: Content) => {
    const late = isDelayed(c);
    const posted = c.publish.status === 'Posted';
    return (
      <div
        key={c.id}
        className={chipClass(c.format === 'reel' ? 'video' : 'post', posted ? 'posted' : late ? 'late' : 'ok')}
        title={`${c.name} · ${FORMAT_LABEL[c.format]} · ${currentStage(c).name} · ${fmtDT(c.publish.scheduledAt)}`}
        onClick={(e) => {
          e.stopPropagation();
          ui.peek(c.id);
        }}
      >
        <Icon n={late && !posted ? 'alert' : 'check'} className="" />
        <span>
          {byId(c.clientId)?.shortCode}: {c.name}
          {c.ads.enabled ? ' · Ads' : ''}
        </span>
      </div>
    );
  };

  return (
    <div>
      <Card className="mb-4">
        <Filters className="mb-0">
          <Input className="min-w-[200px]! flex-1" placeholder="Search content…" value={q} onChange={(e) => setQ(e.target.value)} />
          {!lockClientId && (
            <Select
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
          )}
          {!lockPlanId && (
            <Select value={planId} onChange={(e) => setPlanId(e.target.value)}>
              <option value="">All plans</option>
              {planOpts.map((p) => (
                <option key={p.id} value={p.id}>
                  {byId(p.clientId)?.businessName} · {p.type}
                  {p.type === 'Custom' ? ' (Custom)' : ''}
                </option>
              ))}
            </Select>
          )}
          <Select value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="">All types</option>
            {Object.entries(FORMAT_LABEL).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </Select>
          <Select value={stage} onChange={(e) => setStage(e.target.value)}>
            <option value="">Any stage</option>
            {STAGE_OPTS.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </Select>
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Any status</option>
            <option value="delayed">Delayed</option>
            <option>Scheduled</option>
            <option>Posted</option>
            <option>Not prepared</option>
            <option>Incomplete</option>
          </Select>
          <Select value={who} onChange={(e) => setWho(e.target.value)}>
            <option value="">Anyone</option>
            {members
              .filter((m) => m.active)
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
          </Select>
          <label className="flex flex-wrap items-center gap-2 font-semibold text-muted-foreground">
            <Input type="checkbox" checked={adsOnly} onChange={(e) => setAdsOnly(e.target.checked)} /> Meta Ads only
          </label>
        </Filters>
      </Card>

      <Card>
        <div className="mb-3 flex flex-wrap items-center gap-2.5">
          <Button variant="secondary" size="sm" onClick={() => shift(-1)}>
            ‹
          </Button>
          <div className="min-w-[170px] text-center text-lg font-bold">{title}</div>
          <Button variant="secondary" size="sm" onClick={() => shift(1)}>
            ›
          </Button>
          {!(view === 'day' && dayKey === t) && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                const d = new Date();
                if (view === 'month') d.setDate(1);
                setAnchor(d);
              }}
            >
              {view === 'day' ? 'Back to today' : 'Go to today'}
            </Button>
          )}
          <Segmented
            value={view}
            onChange={(v) => {
              setView(v);
              if (v === 'day') setAnchor(new Date());
            }}
            options={[
              ['month', 'Month'],
              ['week', 'Week'],
              ['day', 'Today'],
            ]}
          />
          <span className="ml-auto text-xs text-muted-foreground">
            {view === 'day' ? `${dueToday.length} due${carried.length ? ` · ${carried.length} delayed` : ''}` : `${filtered.length} items`}
          </span>
          {can('calendar', 'create') && (
            <Button onClick={() => ui.add({ clientId: clientId || undefined, planId: planId || undefined })}>+ Add content</Button>
          )}
        </div>

        {view === 'day' ? (
          <DayAgenda
            day={dayKey}
            due={dueToday}
            carried={carried}
            client={(id) => byId(id)?.shortCode ?? ''}
            person={(id) => members.find((m) => m.id === id)?.name ?? '—'}
            onOpen={(id) => ui.peek(id)}
          />
        ) : (
          <div className="grid grid-cols-[repeat(7,minmax(0,1fr))] gap-2">
            {WD.map((w) => (
              <div className="p-1 text-center text-xs font-semibold text-muted-foreground" key={w}>
                {w}
              </div>
            ))}
            {days.map(({ d, out }) => {
              const k = toDay(d);
              const items = byDay.get(k) ?? [];
              const inPlan = plan && k >= plan.startDate && k <= plan.endDate;
              const pd = inPlan && plan!.postingDays.includes(wdOf(d));
              const max = view === 'week' ? 12 : 3;
              return (
                <div
                  key={k}
                  className={cn(
                    'flex min-w-0 cursor-pointer flex-col gap-1 rounded-xl border border-border bg-muted p-1.5 hover:border-primary',
                    view === 'week' ? 'min-h-[300px]' : 'min-h-[118px] max-lg:min-h-[78px]',
                    out && 'opacity-40',
                    k === t && 'border-primary shadow-[inset_0_0_0_1px_var(--primary)]',
                    pd && 'border-dashed',
                  )}
                  onClick={() =>
                    can('calendar', 'create') && ui.add({ date: k, clientId: clientId || undefined, planId: planId || undefined })
                  }
                >
                  <div className="flex justify-between text-xs font-bold">
                    <span
                      className="rounded px-1 hover:bg-primary hover:text-primary-foreground"
                      title="Open this day"
                      onClick={(e) => {
                        e.stopPropagation();
                        setView('day');
                        setAnchor(d);
                      }}
                    >
                      {d.getDate()}
                    </span>
                    {pd && <i className="text-xs font-semibold text-success not-italic">posting day</i>}
                  </div>
                  {items.slice(0, max).map(chip)}
                  {items.length > max && (
                    <div
                      className="pl-1 text-xs text-muted-foreground"
                      onClick={(e) => {
                        e.stopPropagation();
                        setView('week');
                        setAnchor(d);
                      }}
                    >
                      +{items.length - max} more
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {view !== 'day' && (
          <div className="mt-2.5 flex flex-wrap items-center gap-3.5 text-xs text-muted-foreground">
            <span className={chipClass('video', 'ok', 'cursor-default border-transparent')}>Video</span>
            <span className={chipClass('post', 'ok', 'cursor-default border-transparent')}>Post / Story</span>
            <span className={chipClass('video', 'late', 'cursor-default')}>
              <Icon n="alert" className="" />
              Delayed
            </span>
            <span className={chipClass('video', 'ok', 'cursor-default')}>
              <Icon n="check" className="" />
              On track
            </span>
            <span>
              Click a day to add content · click a chip for a quick view
              {plan ? ' · dashed days are posting days' : ' · pick a plan to see posting days'}
            </span>
          </div>
        )}
      </Card>
      {ui.node}
    </div>
  );
}

/** The Today view: one row per content with what is due that day, and delayed work still open. */
function DayAgenda({
  day,
  due,
  carried,
  client,
  person,
  onOpen,
}: {
  day: string;
  due: Content[];
  carried: Content[];
  client: (id: string) => string;
  person: (id: string) => string;
  onOpen: (id: string) => void;
}) {
  const row = (c: Content, items: ReturnType<typeof plannedOn>) => {
    const s = currentStage(c);
    return (
      <li
        key={c.id}
        onClick={() => onOpen(c.id)}
        className="flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-border bg-card px-4 py-3 transition hover:border-primary"
      >
        <div className="min-w-[220px] flex-1">
          <div className="font-semibold">
            <span className="text-muted-foreground">{client(c.clientId)}:</span> {c.name}
          </div>
          <div className="text-xs text-muted-foreground">
            {FORMAT_LABEL[c.format]} · {person(c.managerId)} · posts {fmtDT(c.publish.scheduledAt)}
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {items.length > 0 ? (
            items.map((x) => (
              <Badge key={x.key} tone={x.done ? 'success' : 'warning'}>
                {x.label} {x.done ? 'done' : 'due'}
              </Badge>
            ))
          ) : (
            <Badge tone="danger">Delayed</Badge>
          )}
        </div>
        <div className="flex items-center gap-1.5 text-xs whitespace-nowrap">
          {s.name} <Tag s={s.status} />
        </div>
      </li>
    );
  };
  return (
    <div className="grid gap-5">
      <section>
        <h4 className="mb-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">Due this day</h4>
        {due.length === 0 ? (
          <Empty>Nothing is due on this day.</Empty>
        ) : (
          <ul className="grid gap-2">{due.map((c) => row(c, plannedOn(c, day)))}</ul>
        )}
      </section>
      {carried.length > 0 && (
        <section>
          <h4 className="mb-2 text-xs font-semibold tracking-wider text-danger uppercase">Delayed from earlier days</h4>
          <ul className="grid gap-2">{carried.map((c) => row(c, []))}</ul>
        </section>
      )}
    </div>
  );
}
