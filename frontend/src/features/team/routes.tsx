import type { AppRoute } from '@/shared/types';
import { MembersPage } from './pages/MembersPage';
import { RolesPage } from './pages/RolesPage';

export const teamRoutes: AppRoute[] = [
  { path: 'team/members', page: 'members', element: <MembersPage /> },
  { path: 'team/roles', page: 'roles', element: <RolesPage /> },
];
