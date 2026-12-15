import type { AppRoute } from '@/shared/types';
import { PlanList } from './pages/PlanList';
import { PlanDetail } from './pages/PlanDetail';
import { CalendarPage } from './pages/CalendarPage';
import { ContentPage } from './pages/ContentPage';
import { ContentDetail } from './pages/ContentDetail';
import { AdsPage } from './pages/AdsPage';
import { TasksPage } from './pages/TasksPage';

export const marketingRoutes: AppRoute[] = [
  { path: 'marketing/plans', page: 'plans', element: <PlanList /> },
  { path: 'marketing/plans/:id', page: 'plans', element: <PlanDetail /> },
  { path: 'marketing/calendar', page: 'calendar', element: <CalendarPage /> },
  { path: 'marketing/content', page: 'content', element: <ContentPage /> },
  { path: 'marketing/content/:id', page: 'content', element: <ContentDetail /> },
  { path: 'marketing/ads', page: 'ads', element: <AdsPage /> },
  { path: 'marketing/tasks', page: 'tasks', element: <TasksPage /> },
];
