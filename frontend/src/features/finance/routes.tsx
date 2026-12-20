import type { AppRoute } from '@/shared/types';
import { BillingPage } from './pages/BillingPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { InvoiceDetail } from './pages/InvoiceDetail';

export const financeRoutes: AppRoute[] = [
  { path: 'billing', page: 'billing', element: <BillingPage /> },
  { path: 'billing/:id', page: 'billing', element: <InvoiceDetail /> },
  { path: 'expenses', page: 'expenses', element: <ExpensesPage /> },
];
