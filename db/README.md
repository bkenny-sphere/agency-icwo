# SICWO database deployment

Deployable Oracle 26ai schema + ORDS wiring for SICWO, following the
`cephisso-deployment/1-Database` conventions (schema `CEPHISSO_SYSTEM`, numeric
identity `ID` PK, `UUID` business key, `CEPHISSO_PLATFORM_ACCOUNTS_ID` tenant FK
with `0` = global template, standard audit columns, native `JSON`, `ROW
ARCHIVAL`). It reuses the platform's `FILES` / `FILES_VECTORS` pipeline and
`CALL_LLM_MODEL` / `GET_EMBEDDINGS` / `COMPARE_FILES`.

The ORDS surface is a **resource module** at `/ords/cephisso_system/v1/sicwo/…`,
built to match the working sibling modules (`crbn-elements` @ `/v1`, `psot.v1` @
`/v1/psot`) rather than AutoREST. This matters for two reasons the earlier
AutoREST attempt got wrong:

- **Path** — AutoREST aliases are a single path segment served at the schema
  root (`/ords/cephisso_system/<alias>`); they cannot produce the `/v1/sicwo/…`
  namespace the app and its siblings use.
- **Auth** — the module is secured with the same `jwt.dev.cephisso.api`
  privilege the sibling modules use, which *is* the Auth0 token scope
  (`VITE_AUTH0_SCOPE`). AutoREST's `p_auto_rest_auth` is a different mechanism
  the app's bearer token does not satisfy, so it returned **401 on a valid
  token**.

## Run order

| # | File | Run as | Purpose |
|---|------|--------|---------|
| 1 | `01-sicwo-tables.sql` | `CEPHISSO_SYSTEM` | Create all `SICWO_*` golden tables, indexes, and `LAST_UPDATED_ON` triggers (idempotent). |
| 2 | `02-sicwo-seed-stage-defs.sql` | `CEPHISSO_SYSTEM` | Seed the global 12-stage master template into `SICWO_STAGE_DEFS` (`MERGE`, re-runnable). Mirrors `src/lib/stages.ts`. |
| 3 | `03-sicwo-ords-module.sql` | `CEPHISSO_SYSTEM` | Publish the `sicwo.v1` resource module at `/v1/sicwo/`: the generic `SICWO_REST` write package, per-table CRUD (`GET/POST` collection + `GET/PUT/PATCH/DELETE` item keyed on `UUID`), the `access/admins`/`access/users` rosters, `POST /ai/analyze`, and the `jwt.dev.cephisso.api` privilege mapping. Fully re-runnable (drops + redefines the module). |
| 4 | `04-sicwo-access-roles.sql` | `CEPHISSO_SYSTEM` | Create the `SICWO_ADMIN` / `SICWO_USER` roles and grant them to users. **This is what lets someone into the app** — the `access/*` rosters in `03` resolve exactly these roles. Edit the constants in section 2 to grant each person; re-runnable/idempotent. |

## How the ORDS module works

- **Collections** (`GET /v1/sicwo/<alias>`) use `json/collection`, so ORDS
  returns the `{items,hasMore,limit,offset,links}` envelope and applies the
  `?q=` filter + `?limit/?offset` paging the frontend HTTP layer expects. **No
  trailing slash** — `…/campaigns?q=…` resolves.
- **Items** (`…/<alias>/{id}`) are keyed on the `UUID` business key; the
  frontend mappers use `UUID` as the external id.
- **Writes** route through `CEPHISSO_SYSTEM.SICWO_REST`, which introspects the
  target table and only touches columns present in the JSON body (identity `ID`
  and `CREATED_ON`/`LAST_UPDATED_ON` are never written; the tenant is taken from
  the `X-Platform-Accounts-Id` header when absent; native `JSON` columns are
  captured with `JSON_QUERY`, `CLOB`/`NUMBER`/`DATE`/`TIMESTAMP` coerced).

## Post-deploy checklist

1. **Base access is explicit** — `access/users` returns holders of `SICWO_USER`
   (base `user`) and `access/admins` holders of `SICWO_ADMIN` (base `admin`),
   both scoped to `VITE_SPHERE_ID`. Sphere membership alone grants **nothing**;
   a person only clears the app-access gate once they've been granted a SICWO
   role via `04-sicwo-access-roles.sql`. If a real user lands on “No access”,
   grant them there (and confirm they have a `CEPHISSO_PLATFORM_USERS` row for
   `VITE_SPHERE_ID` with their Auth0 subject in `AUTH0_USER_ID`).
2. **LLM deployment** — `POST /v1/sicwo/ai/analyze` auto-selects a
   `CRBN_TECH.LLM_MODEL_DEPLOYMENTS` row for the tenant (falling back to any).
   Confirm at least one deployment exists.
3. **Workflow roles** — SICWO workflow tiers (`leadership`, `pm`, `legal`,
   `finance`) live in `SICWO_ROLE_ASSIGNMENTS` and are managed from the app's
   Admin → Roles page; they layer on top of the base `admin`/`user` access.

## Notes

- Run `03` while connected as `CEPHISSO_SYSTEM` (the script hard-fails
  otherwise): `ORDS.DEFINE_MODULE` targets the *connected* schema, so running as
  `ADMIN` would publish under `/ords/admin/…` and 404 at
  `/ords/cephisso_system/v1/sicwo/…`.
- All mutations and AI actions are written to `SICWO_AUDIT_LOG` from the app so a
  campaign is reconstructable end-to-end.
