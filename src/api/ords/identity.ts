import type { User, UserRole } from '../types';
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
 * `X-Platform-Accounts-Id` tenant header. Sourced from the configured sphere
 * (VITE_SPHERE_ID); the whole deployment is scoped to a single sphere.
 */
export async function getPrimaryPlatformAccountId(): Promise<string | null> {
  const configured = import.meta.env.VITE_SPHERE_ID;
  return configured ? String(configured) : null;
}

/**
 * Assemble the app `User` from Auth0 claims plus SICWO access resolution.
 *
 * Base access role (`admin`/`user`) comes from the sphere roster resolved via
 * the SICWO module's access/admins|users handlers; the workflow tiers
 * (`leadership`/`pm`/`legal`/`finance`) are layered on from
 * SICWO_ROLE_ASSIGNMENTS. A user with no resolvable role is blocked by the
 * app-access gate in src/lib/auth.tsx.
 */
export async function getCurrentUser(claims: Auth0Claims): Promise<User> {
  const access = await getBaseAccess(claims.sub ?? '');

  const { firstName, lastName } = splitName(claims);
  const id = access.userId || claims.sub || claims.email || 'unknown';

  const baseRole: UserRole | null = access.isAdmin ? 'admin' : access.isUser ? 'user' : null;
  const workflowRoles = await listRolesForUser(id).catch(() => [] as UserRole[]);
  const roles = [...new Set([...(baseRole ? [baseRole] : []), ...workflowRoles])];

  return {
    id,
    firstName,
    lastName,
    email: claims.email ?? '',
    roles,
    department: '',
    avatarUrl: claims.picture ?? null,
    active: true,
    createdAt: new Date().toISOString(),
  };
}

/** Directory of platform users (for pickers + role admin). */
export async function listUsers(): Promise<User[]> {
  return listDirectory();
}
