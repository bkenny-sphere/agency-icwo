import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  type ReactNode,
} from 'react';
import { useAuth0 } from '@auth0/auth0-react';
import type { User } from '@/api/types';
import { ords } from '@/api/ords';
import type { Auth0Claims } from '@/api/ords/identity';
import {
  setAccessTokenProvider,
  setForceRefreshProvider,
  setPlatformAccountProvider,
  setUnauthorizedHandler,
} from '@/api/runtime';

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  /** True once the user holds at least a base access role. */
  canAccess: boolean;
  isLoading: boolean;
  login: () => void;
  logout: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

const PROFILE_MAX_RETRIES = 2;
const PROFILE_RETRY_DELAY_MS = 1500;
const REFRESH_MARGIN_MS = 60_000;

function decodeJwtExp(token: string): number | null {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

async function retryAsync<T>(fn: () => Promise<T>, retries: number, delayMs: number): Promise<T> {
  let lastError: unknown;
  for (let i = 0; i <= retries; i++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (i < retries) await new Promise((r) => setTimeout(r, delayMs));
    }
  }
  throw lastError;
}

/**
 * Bridges the Auth0 PKCE session to the app's `User` model and wires the
 * runtime token/tenant providers consumed by the ORDS client.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const {
    isAuthenticated,
    isLoading: auth0Loading,
    user: auth0User,
    getAccessTokenSilently,
    loginWithRedirect,
    logout: auth0Logout,
  } = useAuth0();

  const [user, setUser] = useState<User | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const tenantRef = useRef<string | null>(null);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scheduleRef = useRef<(token: string) => void>(() => {});

  useEffect(() => {
    scheduleRef.current = (token: string) => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
      const exp = decodeJwtExp(token);
      if (!exp) return;
      const delay = Math.max(exp - Date.now() - REFRESH_MARGIN_MS, 0);
      refreshTimerRef.current = setTimeout(() => {
        getAccessTokenSilently({ cacheMode: 'off' })
          .then((newToken) => {
            if (newToken) scheduleRef.current(newToken);
          })
          .catch(() => {});
      }, delay);
    };

    setAccessTokenProvider(async () => {
      if (!isAuthenticated) return null;
      try {
        const token = await getAccessTokenSilently();
        if (token) scheduleRef.current(token);
        return token;
      } catch {
        return null;
      }
    });
    setForceRefreshProvider(async () => {
      try {
        return await getAccessTokenSilently({ cacheMode: 'off' });
      } catch {
        return null;
      }
    });
    setPlatformAccountProvider(() => tenantRef.current);
    // A 401 that already survived a silent token refresh (see ApiClient) means
    // the caller lacks ACCESS to that resource — not that the Auth0 session is
    // dead. Do NOT bounce to login: that loops forever against the no-access
    // rosters and never lets the user see why. Instead let role resolution fall
    // through to `canAccess === false`, which renders the "No access" screen and
    // stays there. Genuine session expiry is handled by the silent-refresh timer
    // above; if the Auth0 session is truly gone, `isAuthenticated` flips false
    // and routing shows the login page on its own.
    setUnauthorizedHandler(() => {});
  }, [isAuthenticated, getAccessTokenSilently]);

  // Clear user during render (not in effect) when the auth session drops.
  const prevAuthKey = useRef<string | null>(null);
  const authKey = isAuthenticated && auth0User ? (auth0User.sub ?? 'authed') : null;
  if (authKey !== prevAuthKey.current) {
    prevAuthKey.current = authKey;
    if (!authKey && user) setUser(null);
  }

  useEffect(() => {
    let cancelled = false;
    if (!isAuthenticated || !auth0User) return;

    setProfileLoading(true);
    retryAsync(
      async () => {
        tenantRef.current = await ords.getPrimaryPlatformAccountId();
        return await ords.getCurrentUser(auth0User as Auth0Claims);
      },
      PROFILE_MAX_RETRIES,
      PROFILE_RETRY_DELAY_MS,
    )
      .then((appUser) => {
        if (!cancelled) setUser(appUser);
      })
      .catch(() => {
        if (!cancelled) setUser(null);
      })
      .finally(() => {
        if (!cancelled) setProfileLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, auth0User]);

  useEffect(() => {
    return () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    };
  }, []);

  const login = useCallback(() => {
    void loginWithRedirect();
  }, [loginWithRedirect]);

  const logout = useCallback(() => {
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    tenantRef.current = null;
    setUser(null);
    void auth0Logout({ logoutParams: { returnTo: window.location.origin } });
  }, [auth0Logout]);

  const isLoading = auth0Loading || (isAuthenticated && profileLoading && !user);
  const canAccess = !!user && user.roles.length > 0;

  return (
    <AuthContext
      value={{
        user,
        isAuthenticated: isAuthenticated && !!user,
        canAccess,
        isLoading,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
