import { Navigate } from 'react-router-dom';
import { useAuth0 } from '@auth0/auth0-react';

export default function CallbackPage() {
  const { isLoading, isAuthenticated, error } = useAuth0();

  if (error) return <Navigate to="/login" replace />;
  if (!isLoading) return <Navigate to={isAuthenticated ? '/dashboard' : '/login'} replace />;

  return (
    <div className="flex h-dvh items-center justify-center">
      <div className="size-8 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600" />
    </div>
  );
}
