import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '@/shared/hooks/auth';
import { useTheme } from '@/shared/hooks/useTheme';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { AppLayout } from './layout/AppLayout';
import { routes } from './routes';
import { NotFoundPage } from './NotFoundPage';
import { Card, Empty } from '@/shared/ui';

export default function App() {
  useTheme();
  const { user, ready, can } = useAuth();
  if (!ready) return null;
  if (!user)
    return (
      <Routes>
        <Route path="*" element={<LoginPage />} />
      </Routes>
    );
  return (
    <Routes>
      <Route path="/login" element={<Navigate to="/" replace />} />
      <Route element={<AppLayout />}>
        {routes.map((r) => (
          <Route
            key={r.path}
            path={r.path}
            index={r.path === ''}
            element={
              can(r.page) ? (
                r.element
              ) : (
                <Card>
                  <Empty>You don't have access to this page. Ask an admin to update your role.</Empty>
                </Card>
              )
            }
          />
        ))}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
