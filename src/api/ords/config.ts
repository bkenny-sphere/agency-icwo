/* ------------------------------------------------------------------ */
/*  ORDS module base URLs.                                             */
/*                                                                     */
/*  Defaults are derived from VITE_ORDS_BASE (the cephisso_system      */
/*  root, e.g. https://<host>/ords/cephisso_system) but each module    */
/*  can be overridden individually.                                    */
/* ------------------------------------------------------------------ */

const root = (import.meta.env.VITE_ORDS_BASE ?? '').replace(/\/$/, '');

export const ordsBases = {
  /**
   * crbn-elements module (/v1): cross-cutting CRUD + identity/access-management
   * (/my/user*, access-management/*) + the reused FILES endpoints.
   */
  crbnElements: import.meta.env.VITE_ORDS_CRBN_ELEMENTS ?? `${root}/v1`,
  /**
   * SICWO golden-table CRUD. Exposed as ORDS AutoREST objects (kebab aliases:
   * campaigns, campaign-stages, creators, approvals, ...) under the schema
   * AutoREST root, which natively provides the `items/hasMore/limit/offset`
   * envelope + `?q=` filtering this app's HTTP layer consumes. See db/03.
   */
  sicwo: import.meta.env.VITE_ORDS_SICWO ?? root,
  /**
   * SICWO custom REST module (base path v1/sicwo/): hosts the AI orchestration
   * handler POST /ai/analyze (RAG/draft over CALL_LLM_MODEL/COMPARE_FILES). See
   * db/04.
   */
  sicwoFn: import.meta.env.VITE_ORDS_SICWO_FN ?? `${root}/v1/sicwo`,
} as const;
