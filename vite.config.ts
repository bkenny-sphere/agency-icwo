import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  // Dev-only reverse proxy so the browser talks to ORDS same-origin and skips
  // CORS preflight entirely. Set ORDS_PROXY_TARGET to the API gateway host
  // (origin only, no path) and point VITE_ORDS_BASE at the relative '/ords/...'
  // path. The gateway validates the Auth0 JWT and maps REMOTE_IDENT ->
  // ords_ctx.auth0_id so RLS-protected reads resolve to the caller.
  const ordsProxyTarget = env.ORDS_PROXY_TARGET || 'https://dev.api.cephisso.dev';

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      port: 5174,
      open: true,
      proxy: {
        '/ords': {
          target: ordsProxyTarget,
          changeOrigin: true,
          secure: true,
        },
      },
    },
  };
});
