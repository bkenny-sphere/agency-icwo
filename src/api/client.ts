import type { ApiError } from './types';
import {
  getAccessToken,
  forceRefreshToken,
  getPlatformAccount,
  handleUnauthorized,
} from './runtime';

/**
 * Low-level authed fetch client for ORDS.
 *
 * - Injects the Auth0 bearer token (via the runtime provider).
 * - Injects the `X-Platform-Accounts-Id` tenant header.
 * - Normalizes errors into `ApiError`.
 * - On 401, forces a token refresh and retries once before redirecting to login.
 *
 * One instance is created per ORDS module (different base URLs) by the adapter.
 */
class ApiClient {
  private baseUrl: string;

  constructor(baseUrl = '') {
    this.baseUrl = baseUrl.replace(/\/$/, '');
  }

  async fetch<T>(endpoint: string, options: RequestInit = {}, _isRetry = false): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    const token = await getAccessToken();
    const tenant = getPlatformAccount();

    const headers: Record<string, string> = {
      ...(options.headers as Record<string, string>),
    };
    // Only advertise a JSON body when one is actually sent. Sending
    // Content-Type: application/json on a bodyless request (e.g. DELETE) makes
    // ORDS try to parse an empty body and fail with a 400.
    if (options.body != null && !('Content-Type' in headers)) {
      headers['Content-Type'] = 'application/json';
    }
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (tenant) headers['X-Platform-Accounts-Id'] = tenant;

    const response = await fetch(url, { ...options, headers });

    if (response.status === 401) {
      if (!_isRetry) {
        const freshToken = await forceRefreshToken();
        if (freshToken) {
          headers['Authorization'] = `Bearer ${freshToken}`;
          const retry = await fetch(url, { ...options, headers });
          if (retry.status === 401) {
            handleUnauthorized();
            throw {
              status: 401,
              message: 'Session expired',
              code: 'UNAUTHORIZED',
            } satisfies ApiError;
          }
          if (!retry.ok) {
            throw await this.toApiError(retry);
          }
          return this.parseResponse<T>(retry);
        }
      }
      handleUnauthorized();
      throw { status: 401, message: 'Session expired', code: 'UNAUTHORIZED' } satisfies ApiError;
    }

    if (!response.ok) {
      throw await this.toApiError(response);
    }

    return this.parseResponse<T>(response);
  }

  private async toApiError(response: Response): Promise<ApiError> {
    try {
      return (await response.json()) as ApiError;
    } catch {
      return { status: response.status, message: response.statusText, code: 'UNKNOWN_ERROR' };
    }
  }

  private async parseResponse<T>(response: Response): Promise<T> {
    if (response.status === 204) {
      return undefined as T;
    }
    const text = await response.text();
    return (text ? JSON.parse(text) : undefined) as T;
  }

  get<T>(endpoint: string): Promise<T> {
    return this.fetch<T>(endpoint, { method: 'GET' });
  }

  post<T>(endpoint: string, body?: unknown): Promise<T> {
    return this.fetch<T>(endpoint, {
      method: 'POST',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  }

  patch<T>(endpoint: string, body: unknown): Promise<T> {
    return this.fetch<T>(endpoint, { method: 'PATCH', body: JSON.stringify(body) });
  }

  put<T>(endpoint: string, body: unknown): Promise<T> {
    return this.fetch<T>(endpoint, { method: 'PUT', body: JSON.stringify(body) });
  }

  delete<T>(endpoint: string): Promise<T> {
    return this.fetch<T>(endpoint, { method: 'DELETE' });
  }
}

export { ApiClient };
