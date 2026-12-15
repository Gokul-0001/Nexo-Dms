import type { AppRoute } from '@/shared/types';
import { ClientList } from './pages/ClientList';
import { ClientDetail } from './pages/ClientDetail';

export const clientRoutes: AppRoute[] = [
  { path: 'clients', page: 'clients', element: <ClientList /> },
  { path: 'clients/:id', page: 'clients', element: <ClientDetail /> },
];
