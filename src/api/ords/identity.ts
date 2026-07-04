import type { User, UserRole } from '../types';
import { col, crbnClient, fetchList, str, type OrdsRow } from './http';
import { getBaseAccess, listDirectory } from './access';
import { listRolesForUser } from './roleAssignments';

/** Minimal subset of the Auth0 user/profile claims we rely on. */
export interface Auth0Claims {
  sub?: string;
  email?: string;
  given_name?: string;
  family_name?: string;
  name?: string;
  nickname?: string;
  picture?: string;
  [key: string]: unknown;
}

function splitName(claims: Auth0Claims): { firstName: string; lastName: string } {
  if (claims.given_name || claims.family_name) {
    return { firstName: claims.given_name ?? '', lastName: claims.family_name ?? '' };
  }
  const full = (claims.name ?? claims.nickname ?? claims.email ?? '').trim();
  const [first, ...rest] = full.split(' ');
  return { firstName: first ?? '', lastName: rest.join(' ') };
}

/**
 * The caller's primary platform account id, used for the
 * `X-Platform-Accounts-Id` tenant header.
 */
export async function getPrimaryPlatformAccountId(): Promise<string | null> {
  // Prefer the configured sphere; fall back to the caller's first account.
  const configured = import.meta.env.VITE_SPHERE_ID;
  if (configured) return String(configured);
  try {
    const rows = await fetchList<OrdsRow>(crbnClient, '/my/user/platform-accounts');
    const first = rows[0];
    if (!first) return null;
    return (
      str(
        col(first, 'cephisso_platform_accounts_id') ??
          col(first, 'platform_accounts_id') ??
          col(first, 'id'),
      ) || null
    );
  } catch {
    return null;
  }
}

/**
 * Assemble the app `User` from Auth0 claims plus SICWO access resolution.
 *
 * Base access role (`admin`/`user`) comes from the CEPHISSO sphere roster; the
 * workflow tiers (`leadership`/`pm`/`legal`/`finance`) are layered on from the
 * SICWO role-assignments table. A user with no resolvable role is blocked by
 * the app-access gate in src/lib/auth.tsx.
 */
export async function getCurrentUser(claims: Auth0Claims): Promise<User> {
  const [access, heartbeat] = await Promise.all([
    getBaseAccess(claims.sub ?? ''),
    crbnClient.get<OrdsRow>('/my/user').catch(() => ({}) as OrdsRow),
  ]);

  const { firstName, lastName } = splitName(claims);
  const id =
    access.userId ||
    str(col(heartbeat, 'id') ?? col(heartbeat, 'user_id') ?? col(heartbeat, 'auth0_user_id')) ||
    claims.sub ||
    claims.email ||
    'unknown';

  const baseRole: UserRole | null = access.isAdmin ? 'admin' : access.isUser ? 'user' : null;
  const workflowRoles = await listRolesForUser(id).catch(() => [] as UserRole[]);
  const roles = [...new Set([...(baseRole ? [baseRole] : []), ...workflowRoles])];

  return {
    id,
    firstName,
    lastName,
    email: claims.email ?? str(col(heartbeat, 'email')),
    roles,
    department: str(col(heartbeat, 'department')),
    avatarUrl: claims.picture ?? null,
    active: true,
    createdAt: str(col(heartbeat, 'created_on')) || new Date().toISOString(),
  };
}

/** Directory of platform users (for pickers + role admin). */
export async function listUsers(): Promise<User[]> {
  return listDirectory();
}
