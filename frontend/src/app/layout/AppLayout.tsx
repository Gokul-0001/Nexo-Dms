import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { ErrorBoundary } from '../ErrorBoundary';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { Breadcrumbs } from './Breadcrumbs';
import { useCrumbs } from './useCrumbs';

export function AppLayout() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const crumbs = useCrumbs();
  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar open={open} onNavigate={() => setOpen(false)} />
      {open && <div className="fixed inset-0 z-30 bg-black/50 lg:hidden" onClick={() => setOpen(false)} />}
      <div className="flex min-w-0 flex-1 flex-col">
        <Header onMenu={() => setOpen((o) => !o)} />
        <main className="flex-1 overflow-auto p-4 sm:p-6">
          <ErrorBoundary key={pathname}>
            {crumbs.length > 1 && (
              <div className="mb-3">
                <Breadcrumbs items={crumbs} />
              </div>
            )}
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}
