/* ------------------------------------------------------------------ */
/*  Runtime providers wired up by the Auth bridge.                     */
/*                                                                     */
/*  The HTTP client must not depend on React, so the Auth0-backed      */
/*  token/tenant getters are injected here at app start                */
/*  (see src/lib/auth.tsx).                                            */
/* ------------------------------------------------------------------ */

type AccessTokenProvider = () => Promise<string | null>;
type PlatformAccountProvider = () => string | null;
type UnauthorizedHandler = () => void;

let accessTokenProvider: AccessTokenProvider = async () => null;
let forceRefreshProvider: AccessTokenProvider = async () => null;
let platformAccountProvider: PlatformAccountProvider = () => null;
let unauthorizedHandler: UnauthorizedHandler = () => {};

export function setAccessTokenProvider(fn: AccessTokenProvider): void {
  accessTokenProvider = fn;
}

export function setForceRefreshProvider(fn: AccessTokenProvider): void {
  forceRefreshProvider = fn;
}

export function setPlatformAccountProvider(fn: PlatformAccountProvider): void {
  platformAccountProvider = fn;
}

export function setUnauthorizedHandler(fn: UnauthorizedHandler): void {
  unauthorizedHandler = fn;
}

export async function getAccessToken(): Promise<string | null> {
  try {
    return await accessTokenProvider();
  } catch {
    return null;
  }
}

export async function forceRefreshToken(): Promise<string | null> {
  try {
    return await forceRefreshProvider();
  } catch {
    return null;
  }
}

export function getPlatformAccount(): string | null {
  return platformAccountProvider();
}

export function handleUnauthorized(): void {
  unauthorizedHandler();
}
