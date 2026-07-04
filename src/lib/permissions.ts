import type { ReactNode } from 'react';
import type { ApproverRole, User, UserRole } from '@/api/types';
import { useAuth } from '@/lib/auth';

export type Permission =
  | 'campaign:create'
  | 'campaign:edit'
  | 'campaign:delete'
  | 'stage:advance'
  | 'creator:manage'
  | 'ai:run'
  | 'approval:act'
  | 'approval:leadership'
  | 'approval:legal'
  | 'approval:finance'
  | 'approval:client'
  | 'admin:roles';

/**
 * Additive ability model mapped to the brief's access tiers:
 *  - admin       : full access (superset of all workflow roles).
 *  - leadership  : approves exceptions, material changes, escalations, payment
 *                  exceptions; can act on any approval gate.
 *  - pm          : day-to-day execution, trackers, AI review, prepares work.
 *  - legal       : agreement language, usage rights, redlines, regulated claims.
 *  - finance     : payment readiness/scheduling, invoice matching, closeout.
 *  - user        : base access (read + participate); no approval authority.
 */
const PERMISSION_MAP: Record<Permission, UserRole[]> = {
  'campaign:create': ['pm', 'leadership', 'admin'],
  'campaign:edit': ['pm', 'leadership', 'legal', 'finance', 'admin'],
  'campaign:delete': ['admin'],
  'stage:advance': ['pm', 'leadership', 'legal', 'finance', 'admin'],
  'creator:manage': ['pm', 'leadership', 'admin'],
  'ai:run': ['pm', 'leadership', 'legal', 'finance', 'admin'],
  'approval:act': ['pm', 'leadership', 'legal', 'finance', 'admin'],
  'approval:leadership': ['leadership', 'admin'],
  'approval:legal': ['legal', 'leadership', 'admin'],
  'approval:finance': ['finance', 'leadership', 'admin'],
  // Client approvals are recorded by staff-proxy: PM/leadership/admin may log them.
  'approval:client': ['pm', 'leadership', 'admin'],
  'admin:roles': ['admin'],
};

export function hasPermission(user: User | null, permission: Permission): boolean {
  if (!user) return false;
  const allowed = PERMISSION_MAP[permission];
  if (!allowed) return false;
  return user.roles.some((role) => allowed.includes(role));
}

/** Can this user act on an approval item requiring the given gate role? */
export function canApproveRole(user: User | null, role: ApproverRole): boolean {
  if (!user) return false;
  if (user.roles.includes('admin')) return true;
  switch (role) {
    case 'leadership':
      return hasPermission(user, 'approval:leadership');
    case 'legal':
      return hasPermission(user, 'approval:legal');
    case 'finance':
      return hasPermission(user, 'approval:finance');
    case 'client':
      return hasPermission(user, 'approval:client');
    case 'pm':
      return user.roles.some((r) => ['pm', 'leadership', 'admin'].includes(r));
    default:
      return false;
  }
}

export function usePermission(permission: Permission): boolean {
  const { user } = useAuth();
  return hasPermission(user, permission);
}

export function PermissionGate({
  permission,
  children,
  fallback = null,
}: {
  permission: Permission;
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const allowed = usePermission(permission);
  if (!allowed) return fallback;
  return children;
}
