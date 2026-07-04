import { lazy, Suspense } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/lib/auth';

const NoAccessPage = lazy(() => import('@/features/auth/NoAccessPage'));

export function ProtectedRoute() {
  const { isAuthenticated, canAccess, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex h-dvh items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="size-8 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600" />
          <span className="text-sm text-text-secondary">Loading&hellip;</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!canAccess) {
    return (
      <Suspense fallback={null}>
        <NoAccessPage />
      </Suspense>
    );
  }

  return <Outlet />;
}
