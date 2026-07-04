import { ApiClient } from '../client';
import { ordsBases } from './config';

/** Per-module clients (each carries its own base URL). */
export const crbnClient = new ApiClient(ordsBases.crbnElements);
/** SICWO golden-table CRUD (AutoREST). */
export const sicwoClient = new ApiClient(ordsBases.sicwo);
/** SICWO custom REST module (AI orchestration handler). */
export const sicwoFnClient = new ApiClient(ordsBases.sicwoFn);

/** Shape of an ORDS AutoREST collection response. */
export interface OrdsListResponse<T> {
  items: T[];
  hasMore?: boolean;
  limit?: number;
  offset?: number;
  count?: number;
}

/** A raw ORDS row (column names may be upper- or lower-case). */
export type OrdsRow = Record<string, unknown>;

export interface OrdsQueryOptions {
  /** ORDS `?q=` filter object, e.g. { campaign_id: 'cmp_1' }. */
  q?: Record<string, unknown>;
  limit?: number;
  offset?: number;
}

/** Build the `?q=&limit=&offset=` query string for an ORDS list call. */
export function ordsQuery(opts: OrdsQueryOptions = {}): string {
  const sp = new URLSearchParams();
  if (opts.q && Object.keys(opts.q).length > 0) {
    sp.set('q', JSON.stringify(opts.q));
  }
  if (opts.limit != null) sp.set('limit', String(opts.limit));
  if (opts.offset != null) sp.set('offset', String(opts.offset));
  const s = sp.toString();
  return s ? `?${s}` : '';
}

/**
 * Fetch a full ORDS collection, following pagination until `hasMore` is false.
 * `path` is the resource path WITHOUT query string (e.g. '/campaigns'). The
 * SICWO resource module matches collection routes without a trailing slash
 * (like the sibling psot.v1 module), so `${base}/campaigns?q=...` resolves.
 */
export async function fetchList<T = OrdsRow>(
  client: ApiClient,
  path: string,
  opts: OrdsQueryOptions = {},
): Promise<T[]> {
  const pageSize = opts.limit ?? 500;
  let offset = opts.offset ?? 0;
  const all: T[] = [];

  for (let page = 0; page < 100; page++) {
    const qs = ordsQuery({ q: opts.q, limit: pageSize, offset });
    const res = await client.get<OrdsListResponse<T>>(`${path}${qs}`);
    const items = res?.items ?? [];
    all.push(...items);
    if (!res?.hasMore || items.length === 0) break;
    offset += items.length;
  }

  return all;
}

/**
 * Read a single record by its UUID business key via a filtered list.
 */
export async function getOne<T = OrdsRow>(
  client: ApiClient,
  path: string,
  id: string,
  idField = 'uuid',
): Promise<T | undefined> {
  const items = await fetchList<T>(client, path, { q: { [idField]: id }, limit: 1 });
  return items[0];
}

/** Generate a client-side business id (used until the server assigns one). */
export function genId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

/** Tolerant column accessor (handles ORDS upper/lower-case column names). */
export function col<T = unknown>(row: OrdsRow, name: string): T | undefined {
  if (name in row) return row[name] as T;
  const upper = name.toUpperCase();
  if (upper in row) return row[upper] as T;
  const lower = name.toLowerCase();
  if (lower in row) return row[lower] as T;
  return undefined;
}

/** Coerce an ORDS 'Y'/'N' (or boolean/number) flag to boolean. */
export function bool(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') return value.toUpperCase() === 'Y' || value === 'true';
  if (typeof value === 'number') return value !== 0;
  return false;
}

/** Convert a boolean to ORDS numeric 0/1. */
export function numFlag(value: boolean | undefined): number {
  return value ? 1 : 0;
}

/** Best-effort string conversion that preserves null/undefined as ''. */
export function str(value: unknown, fallback = ''): string {
  return value == null ? fallback : String(value);
}

/** Best-effort numeric conversion, null-preserving. */
export function num(value: unknown, fallback: number | null = null): number | null {
  if (value == null || value === '') return fallback;
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Parse an Oracle `json` column that ORDS may return either as a parsed object
 * or as a JSON string. Falls back to `fallback` on any failure.
 */
export function json<T>(value: unknown, fallback: T): T {
  if (value == null) return fallback;
  if (typeof value === 'object') return value as T;
  if (typeof value === 'string') {
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }
  return fallback;
}
