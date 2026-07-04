import type { User } from '../types';
import { bool, col, sicwoClient, str, type OrdsListResponse, type OrdsRow } from './http';

// The sphere (CEPHISSO_PLATFORM_ACCOUNTS_ID) whose roster we resolve. Read
// untyped from Vite env; passed to the access endpoints at call time.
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
 * Fetch a base-access roster from the SICWO module. `admins` = holders of the
 * SICWO_ADMIN role; `users` = holders of SICWO_USER — both scoped to the sphere
 * (sphere membership alone grants nothing). The sphere id is bound from the
 * `account_id` query param the handler expects. Degrades to [] so the
 * app-access gate can block a user with no resolvable access.
 */
async function fetchAccessRows(pattern: 'admins' | 'users'): Promise<OrdsRow[]> {
  if (!SPHERE_ID) return [];
  const qs = `?account_id=${encodeURIComponent(SPHERE_ID)}&limit=500`;
  try {
    const res = await sicwoClient.get<OrdsListResponse<OrdsRow>>(`/access/${pattern}${qs}`);
    return res?.items ?? [];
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
 * sphere's admin + user rosters. SICWO_USER grants `user`; SICWO_ADMIN grants
 * `admin` (which implies `user`). Also resolves the caller's platform-users id.
 */
export async function getBaseAccess(auth0Sub: string): Promise<BaseAccess> {
  if (!auth0Sub) return { isUser: false, isAdmin: false, userId: null };
  const [adminRows, userRows] = await Promise.all([
    fetchAccessRows('admins'),
    fetchAccessRows('users'),
  ]);
  const isAdmin = adminRows.some((r) => auth0IdOf(r) === auth0Sub);
  const isUser = userRows.some((r) => auth0IdOf(r) === auth0Sub) || isAdmin;
  const match = [...adminRows, ...userRows].find((r) => auth0IdOf(r) === auth0Sub);
  const userId = match ? str(col(match, 'id')) || null : null;
  return { isUser, isAdmin, userId };
}

/**
 * Directory of the sphere's members (admins + users, deduped by Auth0 id) for
 * the Roles admin screen + owner pickers. Admins outrank users.
 */
export async function listDirectory(): Promise<User[]> {
  const [adminRows, userRows] = await Promise.all([
    fetchAccessRows('admins'),
    fetchAccessRows('users'),
  ]);
  const byKey = new Map<string, User>();
  for (const r of userRows) {
    const key = auth0IdOf(r) || str(col(r, 'id'));
    if (key) byKey.set(key, mapAccessUser(r, ['user']));
  }
  for (const r of adminRows) {
    const key = auth0IdOf(r) || str(col(r, 'id'));
    if (key) byKey.set(key, mapAccessUser(r, ['admin']));
  }
  return [...byKey.values()];
}
