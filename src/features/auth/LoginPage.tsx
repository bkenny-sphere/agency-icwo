import { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { Button } from '@/components/ui/button';

export default function LoginPage() {
  const { isAuthenticated, isLoading, login } = useAuth();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      login();
    }
  }, [isLoading, isAuthenticated, login]);

  if (isAuthenticated) return <Navigate to="/dashboard" replace />;

  return (
    <div className="flex h-dvh flex-col items-center justify-center gap-6 bg-sidebar-background text-sidebar-foreground">
      <div className="flex items-center gap-3">
        <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-brand-500 font-heading text-xl font-bold text-brand-950">
          S
        </span>
        <div>
          <div className="font-heading text-2xl font-semibold">SICWO</div>
          <div className="text-xs uppercase tracking-widest text-sidebar-foreground/60">
            Sulphur Campaign Ops
          </div>
        </div>
      </div>
      <p className="text-sm text-sidebar-foreground/70">Redirecting to secure sign-in…</p>
      <Button onClick={login} variant="secondary">
        Sign in
      </Button>
    </div>
  );
}
