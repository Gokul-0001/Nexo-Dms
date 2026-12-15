import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAll } from '@/shared/hooks/useAll';
import { useAuth } from '@/shared/hooks/auth';
import { useTheme } from '@/shared/hooks/useTheme';
import { Avatar, Icon } from '@/shared/ui';
import { cn } from '@/shared/lib/cn';
import { durationText, fmtDT } from '@/shared/lib/dates';
import { isPublishLate, lateStages, stageDelay } from '@/features/marketing/lib/delay';
import { titleFor } from '../navigation';

export function Header({ onMenu }: { onMenu: () => void }) {
  const { user, role, can, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const nav = useNavigate();
  const loc = useLocation();
  const { clients, plans, contents } = useAll();
  const [menu, setMenu] = useState<'' | 'profile' | 'bell'>('');
  const [q, setQ] = useState('');

  const title = titleFor(loc.pathname);
  useEffect(() => {
    document.title = `${title} · NEXO`;
  }, [title]);

  const notes = useMemo(() => {
    const now = Date.now();
    const out: { id: string; t: string; s: string; to: string }[] = [];
    for (const c of contents) {
      const to = '/marketing/content?open=' + c.id;
      for (const s of lateStages(c, now))
        out.push({ id: c.id + s.key, t: `${c.name}: ${s.name} is late`, s: `${durationText(stageDelay(s, now))} overdue`, to });
      const ms = new Date(c.publish.scheduledAt).getTime() - now;
      if (c.publish.status !== 'Posted' && ms > 0 && ms < 24 * 36e5)
        out.push({ id: c.id + 'pub', t: `Reminder: ${c.name} publishes soon`, s: fmtDT(c.publish.scheduledAt), to });
      else if (c.publish.status !== 'Posted' && isPublishLate(c, now))
        out.push({ id: c.id + 'late', t: `${c.name} was not posted on time`, s: fmtDT(c.publish.scheduledAt), to });
    }
    return out;
  }, [contents]);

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
                {notes.slice(0, 12).map((n) => (
                  <div
                    key={n.id}
                    className="cursor-pointer border-b border-border px-3.5 py-2.5 last:border-0 hover:bg-muted"
                    onClick={() => {
                      setMenu('');
                      nav(n.to);
                    }}
                  >
                    {n.t}
                    <small className="block text-xs text-muted-foreground">{n.s}</small>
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
