import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import { useAuth } from '@/shared/hooks/auth';
import { Avatar, Icon, IconTile } from '@/shared/ui';
import { cn } from '@/shared/lib/cn';
import type { NavItem } from '@/shared/types';
import { financeNav, leadsNav, mainNav, payrollNav, services, systemNav, teamNav } from '../navigation';

const Group = ({ title }: { title: string }) => (
  <div className="px-3 pt-4 pb-1.5 text-xs font-semibold tracking-wider text-muted-foreground uppercase">{title}</div>
);

export function Sidebar({ open, onNavigate }: { open: boolean; onNavigate: () => void }) {
  const { user, role, can, logout } = useAuth();
  const nav = useNavigate();
  const [closed, setClosed] = useState<Record<string, boolean>>({});

  const link = (i: NavItem) =>
    can(i.page) && (
      <NavLink
        key={i.to}
        to={i.to}
        end={i.to === '/'}
        onClick={onNavigate}
        className={({ isActive }) =>
          cn(
            'group mb-0.5 flex items-center gap-3 rounded-xl px-2 py-1.5 font-medium transition',
            isActive
              ? 'bg-primary text-primary-foreground shadow-md shadow-primary/30'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground',
          )
        }
      >
        {({ isActive }) => (
          <>
            <IconTile n={i.icon} size="sm" active={isActive} />
            {i.label}
          </>
        )}
      </NavLink>
    );
  const group = (title: string, items: NavItem[]) =>
    items.some((i) => can(i.page)) && (
      <>
        <Group title={title} />
        {items.map(link)}
      </>
    );

  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-40 flex w-[248px] shrink-0 -translate-x-full flex-col border-r border-border bg-sidebar transition-transform lg:static lg:translate-x-0',
        open && 'translate-x-0',
      )}
    >
      <div className="flex items-center gap-3 px-4 py-4">
        <div className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 text-lg font-extrabold text-white shadow-lg shadow-primary/30">
          N
        </div>
        <div className="leading-tight">
          <b className="block text-base">NEXO</b>
          <small className="text-xs text-muted-foreground">Professional Manager</small>
        </div>
      </div>
      <nav className="flex-1 scroll-hover overflow-x-hidden overflow-y-auto px-2 pb-2">
        {mainNav.map(link)}
        {group('Leads', leadsNav)}
        {services.some((s) => s.items.some((i) => can(i.page))) && <Group title="Services" />}
        {services.map(
          (s) =>
            s.items.some((i) => can(i.page)) && (
              <div key={s.key}>
                <button
                  onClick={() => setClosed({ ...closed, [s.key]: !closed[s.key] })}
                  className="mb-0.5 flex w-full items-center gap-3 rounded-xl px-2 py-1.5 font-semibold text-foreground transition hover:bg-muted"
                >
                  <IconTile n={s.icon} size="sm" />
                  {s.label}
                  <ChevronDown className={cn('ml-auto size-4 text-muted-foreground transition-transform', closed[s.key] && '-rotate-90')} />
                </button>
                {!closed[s.key] && <div className="ml-4 border-l border-border pl-2">{s.items.map(link)}</div>}
              </div>
            ),
        )}
        {group('Team', teamNav)}
        {group('Finance', financeNav)}
        {group('Payroll', payrollNav)}
        {group('System', systemNav)}
      </nav>
      <div className="space-y-1.5 border-t border-border p-3">
        <div className="flex items-center gap-2.5 rounded-xl bg-muted p-2.5">
          <Avatar name={user!.name} />
          <div className="min-w-0 leading-tight">
            <b className="block truncate">{user!.name}</b>
            <small className="text-xs text-muted-foreground">{role?.name}</small>
          </div>
        </div>
        <button
          onClick={async () => {
            await logout();
            nav('/login');
          }}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 font-medium text-muted-foreground transition hover:bg-danger/10 hover:text-danger"
        >
          <Icon n="logout" />
          Logout
        </button>
      </div>
    </aside>
  );
}
