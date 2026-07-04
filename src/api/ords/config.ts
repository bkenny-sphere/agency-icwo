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
   * SICWO resource module (base path v1/sicwo/), mirroring the sibling
   * crbn-elements / psot.v1 modules. Kebab resources (campaigns,
   * campaign-stages, creators, approvals, ...) are json/collection + json/item
   * handlers that natively provide the `items/hasMore/limit/offset` envelope +
   * `?q=` filtering this app's HTTP layer consumes, and item routes key on the
   * UUID business key. Also hosts access/admins|users and the ai/analyze
   * handler. Secured by the jwt.dev.cephisso.api scope-privilege. See db/03.
   */
  sicwo: import.meta.env.VITE_ORDS_SICWO ?? `${root}/v1/sicwo`,
  /** Same module base — AI orchestration handler lives at /v1/sicwo/ai/analyze. */
  sicwoFn: import.meta.env.VITE_ORDS_SICWO_FN ?? `${root}/v1/sicwo`,
} as const;
