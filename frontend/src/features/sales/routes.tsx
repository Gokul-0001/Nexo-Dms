import type { AppRoute } from '@/shared/types';
import { LeadsPage } from './pages/LeadsPage';
import { MeetingsPage } from './pages/MeetingsPage';

export const salesRoutes: AppRoute[] = [
  { path: 'leads', page: 'leads', element: <LeadsPage /> },
  { path: 'meetings', page: 'meetings', element: <MeetingsPage /> },
];
