import type { RoleAssignment, User, UserRole } from '../types';
import { WORKFLOW_ROLES } from '../types';
import { col, fetchList, genId, sicwoClient, str, type OrdsRow } from './http';
import { listDirectory } from './access';

/**
 * SICWO workflow role assignments (leadership / pm / legal / finance).
 *
 * Source-of-truth split (see plan section 3):
 *   - The CEPHISSO sphere roster owns *access* + the base `admin`/`user` role
 *     (see ./access, ./identity).
 *   - This table (SICWO_ROLE_ASSIGNMENTS via the /role-assignments endpoint)
 *     owns ONLY the workflow tiers that gate stages/approvals. It can never
 *     grant access or the base role, so base-role rows here are ignored on read
 *     and never written.
 */
export function isWorkflowRole(role: UserRole): boolean {
  return (WORKFLOW_ROLES as readonly string[]).includes(role);
}

function mapRoleAssignment(row: OrdsRow): RoleAssignment {
  return {
    id: str(col(row, 'id') ?? col(row, 'uuid')),
    userId: str(col(row, 'user_id')),
    role: (str(col(row, 'role')) || 'user') as UserRole,
    grantedBy: str(col(row, 'created_by')),
    grantedAt: str(col(row, 'created_on')),
  };
}

export async function listRoleAssignments(): Promise<RoleAssignment[]> {
  // Degrade gracefully when the endpoint isn't deployed yet (404 until the
  // SICWO ORDS module is created): callers fall back to base roster roles.
  try {
    const rows = await fetchList(sicwoClient, '/role-assignments');
    return rows.map(mapRoleAssignment);
  } catch {
    return [];
  }
}

/** The WORKFLOW roles a single user holds (used to enrich the signed-in user). */
export async function listRolesForUser(userId: string): Promise<UserRole[]> {
  if (!userId) return [];
  try {
    const rows = await fetchList(sicwoClient, '/role-assignments', { q: { user_id: userId } });
    return rows
      .map((r) => str(col(r, 'role')) as UserRole)
      .filter((r) => r && isWorkflowRole(r));
  } catch {
    return [];
  }
}

/**
 * Reconcile a user's WORKFLOW roles to exactly the given set: delete removed
 * workflow assignments, add missing ones. Base roles (admin/user) are never
 * touched here — CEPHISSO owns those.
 */
export async function setUserRoles(data: { userId: string; roles: UserRole[] }): Promise<void> {
  const desired = new Set(data.roles.filter(isWorkflowRole));
  const existing = (await listRoleAssignments()).filter(
    (a) => a.userId === data.userId && isWorkflowRole(a.role),
  );
  const existingRoles = new Set(existing.map((a) => a.role));

  await Promise.all([
    ...existing
      .filter((a) => !desired.has(a.role))
      .map((a) => sicwoClient.delete(`/role-assignments/${a.id}`)),
    ...[...desired]
      .filter((role) => !existingRoles.has(role))
      .map((role) =>
        sicwoClient.post('/role-assignments', {
          uuid: genId('ra'),
          user_id: data.userId,
          role,
        }),
      ),
  ]);
}

/** Directory users who hold the given workflow role (for assignment pickers). */
export async function listUsersByRole(role: UserRole): Promise<User[]> {
  const [assignments, directory] = await Promise.all([listRoleAssignments(), listDirectory()]);
  const ids = new Set(assignments.filter((a) => a.role === role).map((a) => a.userId));
  return directory.filter((u) => ids.has(u.id));
}
