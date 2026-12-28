import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import type { UserRole } from '../lib/api';
import { useAuth } from '../lib/auth';
import { ButtonLink } from './Button';
import { Layout } from './Layout';
import { Pill } from './Pill';

function SessionLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface text-ink-secondary">
      <p className="text-body-sm font-medium">Checking your session...</p>
    </div>
  );
}

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) return <SessionLoader />;
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }
  return <>{children}</>;
}

export function RequireRole({ roles, children }: { roles: UserRole[]; children: ReactNode }) {
  const { isAuthenticated, loading, hasRole, user } = useAuth();
  const location = useLocation();

  if (loading) return <SessionLoader />;
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }
  if (!hasRole(...roles)) {
    return (
      <Layout>
        <section className="mx-auto flex max-w-lg flex-col items-center px-space-4 py-space-24 text-center">
          <Pill variant="error">403 Forbidden</Pill>
          <h1 className="mt-space-4 text-h2-section font-bold text-ink">Access denied</h1>
          <p className="mt-space-3 text-body-sm text-ink-secondary">
            Your account role (<strong>{user?.role}</strong>) does not have permission to view this
            page. Required role: {roles.join(' or ')}.
          </p>
          <div className="mt-space-6">
            <ButtonLink to="/dashboard" variant="primary">
              Back to dashboard
            </ButtonLink>
          </div>
        </section>
      </Layout>
    );
  }
  return <>{children}</>;
}
