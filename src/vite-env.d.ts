/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_AUTH0_DOMAIN: string;
  readonly VITE_AUTH0_CLIENT_ID: string;
  readonly VITE_AUTH0_AUDIENCE: string;
  readonly VITE_AUTH0_SCOPE: string;
  readonly VITE_AUTH0_REDIRECT_URI?: string;
  readonly VITE_ORDS_BASE: string;
  readonly VITE_ORDS_CRBN_ELEMENTS?: string;
  readonly VITE_ORDS_SICWO?: string;
  readonly VITE_USE_MSW?: string;
  readonly VITE_SPHERE_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
