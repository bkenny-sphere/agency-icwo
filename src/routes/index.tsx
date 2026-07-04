import { createBrowserRouter, Navigate, Outlet } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { ErrorBoundary, NotFoundPage } from '@/lib/error-boundary';
import { usePermission } from '@/lib/permissions';

/** Restricts nested admin routes to admins. */
function AdminGate() {
  const canAdmin = usePermission('admin:roles');
  if (!canAdmin) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}

function PageLoader() {
  return (
    <div className="flex h-64 items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-brand-600" />
    </div>
  );
}

function lazyLoad(factory: () => Promise<{ default: React.ComponentType }>) {
  const Component = lazy(factory);
  return (
    <Suspense fallback={<PageLoader />}>
      <Component />
    </Suspense>
  );
}

const LoginPage = () => lazyLoad(() => import('@/features/auth/LoginPage'));
const CallbackPage = () => lazyLoad(() => import('@/features/auth/CallbackPage'));
const DashboardPage = () => lazyLoad(() => import('@/features/dashboard/DashboardPage'));
const CampaignListPage = () => lazyLoad(() => import('@/features/campaigns/CampaignListPage'));
const CampaignDetailPage = () => lazyLoad(() => import('@/features/campaigns/CampaignDetailPage'));
const ApprovalsPage = () => lazyLoad(() => import('@/features/approvals/ApprovalsPage'));
const CreatorsPage = () => lazyLoad(() => import('@/features/creators/CreatorsPage'));
const RolesPage = () => lazyLoad(() => import('@/features/admin/RolesPage'));

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/callback', element: <CallbackPage /> },
  {
    element: <ProtectedRoute />,
    errorElement: (
      <ErrorBoundary>
        <NotFoundPage />
      </ErrorBoundary>
    ),
    children: [
      {
        element: <AppShell />,
        children: [
          { index: true, element: <Navigate to="/dashboard" replace /> },
          { path: 'dashboard', element: <DashboardPage /> },
          { path: 'campaigns', element: <CampaignListPage /> },
          { path: 'campaigns/:id', element: <CampaignDetailPage /> },
          { path: 'approvals', element: <ApprovalsPage /> },
          { path: 'creators', element: <CreatorsPage /> },
          {
            element: <AdminGate />,
            children: [{ path: 'admin/roles', element: <RolesPage /> }],
          },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
]);
