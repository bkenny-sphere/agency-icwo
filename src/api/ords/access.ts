import type { User } from '../types';
import { bool, col, str, type OrdsRow } from './http';
import { crbnClient } from './http';
import { fetchList } from './http';

// The sphere (CEPHISSO_PLATFORM_ACCOUNTS_ID) whose roster we resolve.
const SPHERE_ID = import.meta.env.VITE_SPHERE_ID as string | undefined;

/** Auth0 subject id stored on the platform user row (column AUTH0_USER_ID). */
function auth0IdOf(row: OrdsRow): string {
  return str(col(row, 'auth0_user_id') ?? col(row, 'autho_user_id'));
}

function mapAccessUser(row: OrdsRow, roles: User['roles']): User {
  return {
    id: str(col(row, 'id') ?? auth0IdOf(row)),
    firstName: str(col(row, 'first_name') ?? col(row, 'given_name')),
    lastName: str(col(row, 'last_name') ?? col(row, 'family_name')),
    email: str(col(row, 'email')),
    roles,
    department: str(col(row, 'department')),
    avatarUrl: null,
    active: !bool(col(row, 'blocked')),
    createdAt: str(col(row, 'created_on') ?? col(row, 'created_at')) || new Date().toISOString(),
  };
}

/**
 * Base-access resolution. In the cephisso deployment the elements module
 * exposes the sphere's platform users; admins are those holding the
 * ADMINISTRATOR role. We resolve the caller's base role by looking up their
 * roster row + roles. Degrades gracefully (returns empty) so the app-access
 * gate can block a user with no resolvable access.
 */
async function fetchDirectoryRows(): Promise<OrdsRow[]> {
  if (!SPHERE_ID) return [];
  try {
    return await fetchList<OrdsRow>(crbnClient, '/access-management/platform-users', {
      q: { cephisso_platform_accounts_id: SPHERE_ID },
    });
  } catch {
    return [];
  }
}

export interface BaseAccess {
  isUser: boolean;
  isAdmin: boolean;
  /** The caller's platform-users id (aligns workflow assignments to a single id). */
  userId: string | null;
}

/**
 * Resolve the caller's base access by matching their Auth0 subject against the
 * sphere directory + their /my/user/roles. Any membership in the sphere grants
 * `user`; the ADMINISTRATOR / admin role grants `admin`.
 */
export async function getBaseAccess(auth0Sub: string): Promise<BaseAccess> {
  if (!auth0Sub) return { isUser: false, isAdmin: false, userId: null };

  const [dirRows, roleRows] = await Promise.all([
    fetchDirectoryRows(),
    fetchList<OrdsRow>(crbnClient, '/my/user/roles').catch(() => [] as OrdsRow[]),
  ]);

  const match = dirRows.find((r) => auth0IdOf(r) === auth0Sub);
  const userId = match ? str(col(match, 'id')) || null : null;

  const roleNames = roleRows
    .map((r) =>
      str(col(r, 'machine_name') ?? col(r, 'title') ?? col(r, 'name')).toLowerCase(),
    )
    .filter(Boolean);
  const isAdmin = roleNames.some((n) => n.includes('admin'));
  // A resolvable roster row (or any role at all) implies at least base user.
  const isUser = !!match || roleNames.length > 0 || isAdmin;

  return { isUser, isAdmin, userId };
}

/** Directory of the sphere's members (for role admin + owner pickers). */
export async function listDirectory(): Promise<User[]> {
  const rows = await fetchDirectoryRows();
  return rows.map((r) => mapAccessUser(r, ['user']));
}
