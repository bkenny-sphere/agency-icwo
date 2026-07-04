import type { Auth0ProviderOptions } from '@auth0/auth0-react';

/**
 * Auth0 public SPA client using Authorization Code + PKCE. Mirrors the cephisso
 * dev tenant configuration (see .env.example). Refresh tokens are cached in
 * localStorage so the ORDS client can silently mint access tokens.
 */
export const auth0Config: Auth0ProviderOptions = {
  domain: import.meta.env.VITE_AUTH0_DOMAIN,
  clientId: import.meta.env.VITE_AUTH0_CLIENT_ID,
  useRefreshTokens: true,
  cacheLocation: 'localstorage',
  authorizationParams: {
    redirect_uri:
      import.meta.env.VITE_AUTH0_REDIRECT_URI ?? `${window.location.origin}/callback`,
    audience: import.meta.env.VITE_AUTH0_AUDIENCE,
    scope: import.meta.env.VITE_AUTH0_SCOPE,
  },
};
