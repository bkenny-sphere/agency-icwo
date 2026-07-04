import { useMemo } from 'react';
import { ShieldCheck } from 'lucide-react';
import type { User, UserRole } from '@/api/types';
import { WORKFLOW_ROLES } from '@/api/types';
import { useDirectory, useRoleAssignments, useSetUserRoles } from '@/api/queries';
import { PageHeader, EmptyState } from '@/components/domain';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/components/ui/toast';
import { initials } from '@/lib/utils';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';

const ROLE_LABELS: Record<string, string> = {
  leadership: 'Leadership / Director',
  pm: 'Project Management',
  legal: 'Legal',
  finance: 'Finance',
};

export default function RolesPage() {
  const { data: users, isLoading } = useDirectory();
  const { data: assignments = [] } = useRoleAssignments();
  const setRoles = useSetUserRoles();

  const rolesByUser = useMemo(() => {
    const map = new Map<string, Set<UserRole>>();
    for (const a of assignments) {
      if (!map.has(a.userId)) map.set(a.userId, new Set());
      map.get(a.userId)!.add(a.role);
    }
    return map;
  }, [assignments]);

  function toggle(user: User, role: UserRole, checked: boolean) {
    const current = new Set(rolesByUser.get(user.id) ?? []);
    if (checked) current.add(role);
    else current.delete(role);
    setRoles.mutate(
      { userId: user.id, roles: [...current] },
      {
        onSuccess: () => toast.success(`Updated ${user.firstName || user.email}`),
        onError: () => toast.error('Failed to update roles'),
      },
    );
  }

  return (
    <div>
      <PageHeader
        title="Roles & access"
        description="Grant workflow tiers (Leadership, PM, Legal, Finance). Base user/admin access is managed in the platform roster."
      />

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : !users || users.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No users found"
          description="No members are resolvable for this workspace roster yet."
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-text-tertiary">
                    <th className="px-4 py-3 font-semibold">Member</th>
                    {WORKFLOW_ROLES.map((r) => (
                      <th key={r} className="px-4 py-3 text-center font-semibold">
                        {ROLE_LABELS[r]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => {
                    const held = rolesByUser.get(u.id) ?? new Set();
                    return (
                      <tr key={u.id} className="border-b border-border last:border-0">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <Avatar className="h-8 w-8">
                              <AvatarFallback>{initials(u.firstName, u.lastName)}</AvatarFallback>
                            </Avatar>
                            <div>
                              <div className="font-medium text-text-primary">
                                {u.firstName} {u.lastName}
                              </div>
                              <div className="text-xs text-text-tertiary">{u.email}</div>
                            </div>
                          </div>
                        </td>
                        {WORKFLOW_ROLES.map((r) => (
                          <td key={r} className="px-4 py-3 text-center">
                            <div className="flex justify-center">
                              <Checkbox
                                checked={held.has(r)}
                                onCheckedChange={(v) => toggle(u, r, v === true)}
                              />
                            </div>
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      <p className="mt-3 text-xs text-text-tertiary">
        <Badge variant="muted" className="mr-1">
          Note
        </Badge>
        Client approvals are recorded by staff on the client&apos;s behalf; there is no external
        client login in this version.
      </p>
    </div>
  );
}
