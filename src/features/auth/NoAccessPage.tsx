import { useAuth } from '@/lib/auth';
import { Button } from '@/components/ui/button';

export default function NoAccessPage() {
  const { logout, user } = useAuth();
  return (
    <div className="flex h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      <span className="font-heading text-4xl font-bold text-brand-500">SICWO</span>
      <h1 className="text-xl font-semibold text-text-primary">No access yet</h1>
      <p className="max-w-md text-sm text-text-secondary">
        {user?.email ? <strong>{user.email}</strong> : 'Your account'} is signed in but does not
        have a SICWO role for this workspace. Ask an administrator to grant you access (base user
        access plus any workflow tier: Leadership, PM, Legal, or Finance).
      </p>
      <Button variant="outline" onClick={logout}>
        Sign out
      </Button>
    </div>
  );
}
