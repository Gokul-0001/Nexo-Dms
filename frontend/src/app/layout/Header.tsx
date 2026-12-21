import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAll } from '@/shared/hooks/useAll';
import { useAuth } from '@/shared/hooks/auth';
import { useTheme } from '@/shared/hooks/useTheme';
import { Avatar, Icon } from '@/shared/ui';
import { cn } from '@/shared/lib/cn';
import { durationText, fmtDT, toDay } from '@/shared/lib/dates';
import { isPublishLate, isStageLate, stageDelay } from '@/features/marketing/lib/delay';
import { canChangeStatus, lockReason, taskStateOf } from '@/features/marketing/lib/content';
import { canCheckWork, workLate } from '@/features/marketing/lib/workTasks';
import { followUpDue, needsUpdate } from '@/features/sales/lib/sales';
import { api } from '@/shared/api/index';
import { useQuery } from '@/shared/hooks/useQuery';
import { titleFor } from '../navigation';

export function Header({ onMenu }: { onMenu: () => void }) {
  const { user, role, can, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const nav = useNavigate();
  const loc = useLocation();
  const { clients, plans, contents, members } = useAll();
  const work = useQuery(() => api.listWorkTasks());
  const salesLeads = useQuery(() => api.listSalesLeads());
  const meetings = useQuery(() => api.listMeetings());
  const [menu, setMenu] = useState<'' | 'profile' | 'bell'>('');
  const [q, setQ] = useState('');

  const title = titleFor(loc.pathname);
  useEffect(() => {
    document.title = `${title} · NEXO`;
  }, [title]);
  // Close the bell or profile menu when moving to another page.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMenu('');
  }, [loc.pathname, loc.search]);

  // Personal notifications: what changed on my tasks, what is waiting for me to check, and deadlines.
  const notes = useMemo(() => {
    const now = Date.now();
    const me = user?.id ?? '';
    const lvl = role?.level ?? 'team';
    const out: { id: string; t: string; s: string; to: string; tone: string; rank: number }[] = [];
    const nameOf = (id?: string) => members.find((m) => m.id === id)?.name ?? 'Someone';
    for (const c of contents) {
      const plan = plans.find((p) => p.id === c.planId);
      const checker = canChangeStatus(c, me, lvl);
      for (const s of c.stages) {
        const to = `/marketing/content/${c.id}?tab=stages&stage=${s.key}`;
        const what = `${s.name} · ${c.name}`;
        const st = taskStateOf(s);
        const mine = s.assigneeIds.includes(me);
        const add = (id: string, t: string, sub: string, tone: string, rank: number) =>
          out.push({ id: c.id + s.key + id, t, s: sub, to, tone, rank });
        if (mine) {
          if (st === 'changes') add('ch', `Changes requested: ${what}`, `${nameOf(s.task?.by)}: ${s.task?.note ?? ''}`, 'bg-danger', 0);
          if (st === 'todo' && !lockReason(c, s, plan) && new Date(s.plannedAt).getTime() - now < 7 * 864e5)
            add('new', `New task ready: ${what}`, `Due ${fmtDT(s.plannedAt)}`, 'bg-primary', 3);
          if (s.status === 'Completed' && s.actualAt && now - new Date(s.actualAt).getTime() < 3 * 864e5)
            add('ok', `Approved: ${what}`, `Completed ${fmtDT(s.actualAt)}`, 'bg-success', 5);
        }
        if (checker && !mine) {
          if (st === 'submitted' && !['Client review', 'Scheduled'].includes(s.status))
            add(
              'chk',
              `To check: ${what}`,
              s.task ? `Submitted by ${nameOf(s.task.by)} · ${fmtDT(s.task.at)}` : `${s.status} · ${s.assigneeIds.map(nameOf).join(', ')}`,
              'bg-warning',
              1,
            );
          if (st === 'blocked') add('pb', `Problem: ${what}`, `${nameOf(s.task?.by)}: ${s.task?.note ?? ''}`, 'bg-danger', 1);
        }
        // Deadlines: my own tasks; leads and content managers also see late work on what they look after.
        if (mine || checker) {
          if (isStageLate(s, now))
            add(
              'late',
              `Late: ${what}`,
              `${durationText(stageDelay(s, now))} overdue${mine ? '' : ` · ${s.assigneeIds.map(nameOf).join(', ') || 'not assigned'}`}`,
              'bg-danger',
              2,
            );
          else if (mine && st !== 'done' && st !== 'submitted') {
            const ms = new Date(s.plannedAt).getTime() - now;
            if (ms > 0 && ms < 864e5) add('soon', `Due soon: ${what}`, fmtDT(s.plannedAt), 'bg-warning', 2);
          }
        }
      }
      if (checker && c.publish.status !== 'Posted' && isPublishLate(c, now))
        out.push({
          id: c.id + 'late',
          t: `${c.name} was not posted on time`,
          s: fmtDT(c.publish.scheduledAt),
          to: `/marketing/content/${c.id}`,
          tone: 'bg-danger',
          rank: 2,
        });
    }
    // Other work from the Tasks page.
    for (const w of work.data ?? []) {
      const to = '/marketing/tasks';
      const mine = w.assigneeIds.includes(me);
      const boss = canCheckWork(w, me, lvl, can('tasks', 'edit'));
      const add = (id: string, t: string, sub: string, tone: string, rank: number) =>
        out.push({ id: w.id + id, t, s: sub, to, tone, rank });
      if (mine) {
        if (w.state === 'changes')
          add('ch', `Changes requested: ${w.title}`, `${nameOf(w.history.at(-1)?.by)}: ${w.note ?? ''}`, 'bg-danger', 0);
        if (w.state === 'todo') add('new', `New task: ${w.title}`, `From ${nameOf(w.createdBy)} · due ${fmtDT(w.dueAt)}`, 'bg-primary', 3);
        if (w.state === 'done' && w.doneAt && w.history.at(-1)?.action === 'Approved' && now - new Date(w.doneAt).getTime() < 3 * 864e5)
          add('ok', `Approved: ${w.title}`, `By ${nameOf(w.history.at(-1)?.by)}`, 'bg-success', 5);
      }
      if (boss && !mine) {
        if (w.state === 'submitted')
          add(
            'chk',
            `To check: ${w.title}`,
            `Submitted by ${nameOf(w.history.at(-1)?.by)} · ${fmtDT(w.history.at(-1)?.at)}`,
            'bg-warning',
            1,
          );
        if (w.state === 'blocked') add('pb', `Problem: ${w.title}`, `${nameOf(w.history.at(-1)?.by)}: ${w.note ?? ''}`, 'bg-danger', 1);
      }
      if ((mine || (boss && w.createdBy === me)) && workLate(w, now))
        add('late', `Late: ${w.title}`, `${durationText(now - new Date(w.dueAt).getTime())} overdue`, 'bg-danger', 2);
    }
    // My leads: follow-ups due today or late.
    const day = toDay(new Date());
    for (const l of salesLeads.data ?? [])
      if (l.ownerId === me && followUpDue(l, day))
        out.push({
          id: l.id + 'fu',
          t: `${l.nextFollowUp < day ? 'Late follow-up' : 'Follow up today'}: ${l.name}`,
          s: `${l.code}${l.company ? ` · ${l.company}` : ''} · ${l.phone}`,
          to: '/leads',
          tone: l.nextFollowUp < day ? 'bg-danger' : 'bg-warning',
          rank: l.nextFollowUp < day ? 2 : 3,
        });
    // My meetings: starting soon (inside the reminder time), later today, or over and not updated.
    for (const m of meetings.data ?? []) {
      if (!m.attendeeIds.includes(me) && m.createdBy !== me) continue;
      const start = new Date(m.at).getTime();
      const to = '/meetings';
      if (needsUpdate(m, now))
        out.push({
          id: m.id + 'up',
          t: `Update the ${m.kind.toLowerCase()}: ${m.title}`,
          s: `Was at ${fmtDT(m.at)}. Completed, missed or cancelled?`,
          to,
          tone: 'bg-warning',
          rank: 2,
        });
      else if (m.status === 'Scheduled' && start > now && m.attendeeIds.includes(me)) {
        const soon = m.reminder > 0 && start - now <= m.reminder * 60_000;
        if (soon || m.at.slice(0, 10) === day)
          out.push({
            id: m.id + 'soon',
            t: `${soon ? `Starts in ${durationText(start - now)}` : `Today ${fmtDT(m.at).split(', ')[1]}`}: ${m.title}`,
            s: `${m.kind} · ${m.category}${m.link ? ' · has a meeting link' : ''}`,
            to,
            tone: soon ? 'bg-primary' : 'bg-muted-foreground',
            rank: soon ? 0 : 4,
          });
      }
    }
    return out.sort((a, b) => a.rank - b.rank);
  }, [contents, plans, members, user, role, work.data, can, salesLeads.data, meetings.data]);

  const term = q.trim().toLowerCase();
  const results =
    term.length > 1
      ? [
          ...clients
            .filter((c) => (c.businessName + c.contactName).toLowerCase().includes(term))
            .slice(0, 4)
            .map((c) => ({ k: 'c' + c.id, t: c.businessName, s: 'Client', to: '/clients/' + c.id })),
          ...contents
            .filter((c) => c.name.toLowerCase().includes(term))
            .slice(0, 5)
            .map((c) => ({ k: c.id, t: c.name, s: 'Content', to: '/marketing/content?open=' + c.id })),
          ...plans
            .filter((p) => p.type.toLowerCase().includes(term))
            .slice(0, 2)
            .map((p) => ({ k: p.id, t: `${p.type} plan`, s: 'Plan', to: '/marketing/plans/' + p.id })),
        ]
      : [];

  const iconBtn =
    'relative grid size-10 place-items-center rounded-xl border border-border bg-card text-foreground transition hover:bg-muted';
  const panel = 'absolute right-0 top-12 z-40 w-72 overflow-hidden rounded-xl border border-border bg-card shadow-2xl';
  const item = 'flex cursor-pointer items-center gap-2 px-3.5 py-2.5 hover:bg-muted';

  return (
    <header
      className="grid h-16 shrink-0 grid-cols-[auto_1fr_auto] items-center gap-3 border-b border-border bg-background px-4 lg:grid-cols-[minmax(0,1fr)_minmax(320px,720px)_minmax(0,1fr)] lg:gap-5 lg:px-6"
      onClick={() => menu && setMenu('')}
    >
      <div className="flex min-w-0 items-center gap-3">
        <button
          className={cn(iconBtn, 'lg:hidden')}
          onClick={(e) => {
            e.stopPropagation();
            onMenu();
          }}
          aria-label="Menu"
        >
          <Icon n="menu" />
        </button>
        <h2 className="hidden truncate text-xl font-bold sm:block">{title}</h2>
      </div>
      <div className="relative w-full">
        <Icon n="search" className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted-foreground" />
        <input
          placeholder="Search clients, content…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="h-11 w-full rounded-full border border-border bg-muted pr-4 pl-10 transition outline-none placeholder:text-muted-foreground focus:border-primary"
        />
        {results.length > 0 && (
          <div className="absolute inset-x-0 top-12 z-40 max-h-80 overflow-auto rounded-xl border border-border bg-card shadow-2xl">
            {results.map((r) => (
              <a
                key={r.k}
                href="#"
                className="block px-3 py-2.5 hover:bg-muted"
                onClick={(e) => {
                  e.preventDefault();
                  setQ('');
                  nav(r.to);
                }}
              >
                <b>{r.t}</b> <span className="text-xs text-muted-foreground">· {r.s}</span>
              </a>
            ))}
          </div>
        )}
      </div>
      <div className="flex items-center justify-end gap-2.5">
        <button
          className={iconBtn}
          onClick={toggle}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
        >
          <Icon n={theme === 'dark' ? 'sun' : 'moon'} />
        </button>
        <div className="relative" onClick={(e) => e.stopPropagation()}>
          <button className={iconBtn} onClick={() => setMenu(menu === 'bell' ? '' : 'bell')} aria-label="Notifications">
            <Icon n="bell" />
            {notes.length > 0 && (
              <span className="absolute -top-1.5 -right-1.5 rounded-full bg-danger px-1.5 py-px text-[11px] font-bold text-white">
                {notes.length}
              </span>
            )}
          </button>
          {menu === 'bell' && (
            <div className={cn(panel, 'w-80')}>
              <div className="border-b border-border px-3.5 py-3 font-bold">Notifications</div>
              <div className="max-h-96 overflow-auto">
                {notes.length === 0 && <div className="p-6 text-center text-muted-foreground">All caught up</div>}
                {notes.slice(0, 20).map((n) => (
                  <div
                    key={n.id}
                    className="cursor-pointer border-b border-border px-3.5 py-2.5 last:border-0 hover:bg-muted"
                    onClick={() => {
                      setMenu('');
                      nav(n.to);
                    }}
                  >
                    <div className="flex items-start gap-2">
                      <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', n.tone)} />
                      <span className="min-w-0">
                        {n.t}
                        <small className="block truncate text-xs text-muted-foreground">{n.s}</small>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="relative" onClick={(e) => e.stopPropagation()}>
          <button className={iconBtn} onClick={() => setMenu(menu === 'profile' ? '' : 'profile')} aria-label="Profile">
            <Avatar name={user!.name} sm />
          </button>
          {menu === 'profile' && (
            <div className={panel}>
              <div className="border-b border-border px-3.5 py-3">
                <b className="block">{user!.name}</b>
                <small className="block text-xs text-muted-foreground">{user!.email}</small>
                <small className="block text-xs text-muted-foreground">{role?.name}</small>
              </div>
              {can('settings') && (
                <div
                  className={item}
                  onClick={() => {
                    setMenu('');
                    nav('/settings');
                  }}
                >
                  <Icon n="settings" />
                  Settings
                </div>
              )}
              <div
                className={item}
                onClick={async () => {
                  await logout();
                  nav('/login');
                }}
              >
                <Icon n="logout" />
                Logout
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
