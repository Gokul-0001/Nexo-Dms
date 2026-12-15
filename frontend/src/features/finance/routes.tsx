import type { AppRoute } from '@/shared/types';
import { BillingPage } from './pages/BillingPage';
import { ExpensesPage } from './pages/ExpensesPage';

export const financeRoutes: AppRoute[] = [
  { path: 'billing', page: 'billing', element: <BillingPage /> },
  { path: 'expenses', page: 'expenses', element: <ExpensesPage /> },
];
