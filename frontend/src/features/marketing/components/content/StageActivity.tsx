import { useState } from 'react';
import { ArrowRight, CalendarClock, CheckCircle2, FileText, History, RefreshCw, ShieldAlert, SkipForward } from 'lucide-react';
import { Content, StageEvent, StageKey } from '@/features/marketing/types';
import type { Member } from '@/shared/types/index';
import { durationText, fmtDT, fmtTime, toDay } from '@/shared/lib/dates';
import { Badge, Segmented, Tag } from '@/shared/ui';
import { cn } from '@/shared/lib/cn';
import { DONE } from '@/features/marketing/lib/content';
import { GRACE_MS } from '@/features/marketing/lib/delay';

type Row = StageEvent & { stage: string; stageKey: StageKey; deadline: string };

/** "2h ago", "3d ago". Falls back to the date for anything older than a week. */
const ago = (at: string, now: number) => {
  const ms = now - new Date(at).getTime();
  if (ms < 6e4) return 'just now';
  if (ms > 7 * 864e5) return fmtDT(at);
  return `${durationText(ms)} ago`;
};

const dayLabel = (at: string, now: number) => {
  const d = at.slice(0, 10);
  const t = toDay(new Date(now));
  const y = toDay(new Date(now - 864e5));
  if (d === t) return 'Today';
  if (d === y) return 'Yesterday';
  return new Date(at).toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
};

/** Everything that happened to the stages, newest first: status changes, uploads, approvals, postpones, with who and when. */
export function StageActivity({ c, members, stageKey }: { c: Content; members: Member[]; stageKey: StageKey }) {
  const [scope, setScope] = useState<'stage' | 'all'>('stage');
  const [now] = useState(() => Date.now());
  const stage = c.stages.find((s) => s.key === stageKey) ?? c.stages[0];
  const all: Row[] = (scope === 'stage' ? [stage] : c.stages)
    .flatMap((s) => s.history.map((h) => ({ ...h, stage: s.name, stageKey: s.key, deadline: s.plannedAt })))
    .map((h, i) => ({ h, i }))
    // Newest first; entries saved in the same moment keep the order they happened in.
    .sort((a, b) => b.h.at.localeCompare(a.h.at) || b.i - a.i)
    .map(({ h }) => h);
  const rows = all;
  const name = (id?: string) => (!id ? 'Someone' : id === 'system' ? 'System' : (members.find((m) => m.id === id)?.name ?? 'Someone'));
  const last = all[0];

  // Group consecutive rows by day.
  const groups: { day: string; items: Row[] }[] = [];
  for (const h of rows) {
    const day = dayLabel(h.at, now);
    const g = groups[groups.length - 1];
    if (g && g.day === day) g.items.push(h);
    else groups.push({ day, items: [h] });
  }

  return (
    <div className="flex max-h-[calc(100vh-7rem)] flex-col rounded-xl border border-border bg-card">
      <div className="border-b border-border p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-base font-semibold">
            <History className="size-4 text-muted-foreground" />
            Activity
          </h3>
          <Segmented
            options={[
              ['stage', 'This stage'],
              ['all', 'All stages'],
            ]}
            value={scope}
            onChange={(v) => {
              setScope(v);
            }}
          />
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          {last ? (
            <>
              {all.length} {all.length === 1 ? 'entry' : 'entries'} · last update <b className="text-foreground">{ago(last.at, now)}</b> by{' '}
              {name(last.by)}
            </>
          ) : scope === 'stage' ? (
            `Nothing recorded for ${stage.name} yet.`
          ) : (
            'Nothing recorded yet.'
          )}
        </p>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {rows.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border px-3 py-3 text-sm text-muted-foreground">
            Status changes, uploads, approvals and date changes will appear here with the time and who did it.
          </p>
        ) : (
          groups.map((g) => (
            <div key={g.day} className="mb-4 last:mb-0">
              <div className="mb-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">{g.day}</div>
              <ol className="relative ml-3 border-l border-border">
                {g.items.map((h, i) => (
                  <Entry key={i} h={h} who={name(h.by)} showStage={scope === 'all'} now={now} />
                ))}
              </ol>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function Entry({ h, who, showStage, now }: { h: Row; who: string; showStage: boolean; now: number }) {
  const done = !!h.toStatus && h.toStatus === DONE;
  const Icon = h.override
    ? ShieldAlert
    : done
      ? CheckCircle2
      : h.type === 'Status'
        ? RefreshCw
        : h.type === 'Note'
          ? FileText
          : h.type === 'Skipped'
            ? SkipForward
            : CalendarClock;
  const tone = h.override
    ? 'bg-danger text-white'
    : done
      ? 'bg-success text-black'
      : h.type === 'Status'
        ? 'bg-primary text-white'
        : h.type === 'Note'
          ? 'bg-muted text-foreground'
          : 'bg-warning text-black';
  const delay = done ? new Date(h.at).getTime() - new Date(h.deadline).getTime() : 0;

  let title: React.ReactNode;
  if (h.type === 'Status' && h.fromStatus && h.toStatus)
    title = (
      <>
        <b>{who}</b> {h.action ? <span className={h.back ? 'text-warning' : ''}>· {h.action}</span> : 'changed the status'}
      </>
    );
  // Task updates (submitted, problem, changes asked) carry an action name; plain notes show their text.
  else if (h.type === 'Note' && h.action)
    title = (
      <>
        <b>{who}</b> <span className={h.back ? 'text-warning' : ''}>· {h.action}</span>
      </>
    );
  else if (h.type === 'Note') title = <span>{h.reason}</span>;
  else if (h.type === 'Postponed')
    title = (
      <>
        <b>{who}</b> postponed it
      </>
    );
  else if (h.type === 'Rescheduled')
    title = (
      <>
        <b>{who}</b> changed the date
      </>
    );
  else if (h.type === 'Skipped') title = <>Stage skipped</>;
  else
    title = (
      <>
        <b>{who}</b> updated it
      </>
    );

  return (
    <li className="relative pb-4 pl-6 last:pb-1">
      <span className={cn('absolute top-0 -left-3 grid size-6 place-items-center rounded-full ring-4 ring-card', tone)}>
        <Icon className="size-3.5" />
      </span>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 text-sm leading-snug">
          {showStage && <div className="text-[11px] font-semibold text-muted-foreground">{h.stage}</div>}
          {title}
        </div>
        <span className="shrink-0 text-xs text-muted-foreground" title={fmtDT(h.at)}>
          {fmtTime(h.at)}
        </span>
      </div>

      {h.fromStatus && h.toStatus && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <Tag s={h.fromStatus} />
          <ArrowRight className="size-3.5 text-muted-foreground" />
          <Tag s={h.toStatus} />
          {done && delay > GRACE_MS && <Badge tone="warning">{durationText(delay)} after deadline</Badge>}
          {done && delay <= GRACE_MS && <Badge tone="success">on time</Badge>}
        </div>
      )}
      {h.to && (
        <div className="mt-1.5 text-xs">
          <span className="text-muted-foreground line-through">{fmtDT(h.from)}</span>
          <ArrowRight className="mx-1 inline size-3 text-muted-foreground" />
          <b>{fmtDT(h.to)}</b>
        </div>
      )}
      {h.reason && (h.type !== 'Note' || !!h.action) && (
        <div className="mt-1.5 rounded-lg border-l-2 border-warning bg-muted px-2.5 py-1.5 text-xs">{h.reason}</div>
      )}
      <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <span>
          {h.type === 'Note' && !h.action ? `${who} · ` : ''}
          {ago(h.at, now)}
        </span>
        {h.override && <Badge tone="danger">Admin override</Badge>}
      </div>
    </li>
  );
}
