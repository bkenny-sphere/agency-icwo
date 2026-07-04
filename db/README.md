# SICWO database deployment

Deployable Oracle 26ai schema + ORDS wiring for SICWO, following the
`cephisso-deployment/1-Database` conventions (schema `CEPHISSO_SYSTEM`, numeric
identity `ID` PK, `UUID` business key, `CEPHISSO_PLATFORM_ACCOUNTS_ID` tenant FK
with `0` = global template, standard audit columns, native `JSON`, `ROW
ARCHIVAL`). It reuses the platform's `FILES` / `FILES_VECTORS` pipeline,
`CALL_LLM_MODEL` / `GET_EMBEDDINGS` / `COMPARE_FILES`, and the permission chain
(`CEPHISSO_PRIVILEGES` → `CEPHISSO_PRIVILEGE_ASSIGNMENT` → `CEPHISSO_ROLES` →
`CEPHISSO_ROLE_ASSIGNMENT` → `CEPHISSO_PLATFORM_USERS`).

## Run order

| # | File | Run as | Purpose |
|---|------|--------|---------|
| 1 | `01-sicwo-tables.sql` | `CEPHISSO_SYSTEM` | Create all `SICWO_*` golden tables, indexes, and `LAST_UPDATED_ON` triggers (idempotent — skips objects that already exist). |
| 2 | `02-sicwo-seed-stage-defs.sql` | `CEPHISSO_SYSTEM` | Seed the global 12-stage master template into `SICWO_STAGE_DEFS` (`MERGE`, re-runnable). Mirrors `src/lib/stages.ts`. |
| 3 | `03-sicwo-ords-autorest.sql` | `CEPHISSO_SYSTEM` | Expose every `SICWO_*` table via ORDS AutoREST with the kebab aliases the frontend expects (`campaigns`, `campaign-stages`, …). |
| 4 | `04-sicwo-ai-module.sql` | `CEPHISSO_SYSTEM` | Publish the custom module `POST /v1/sicwo/ai/analyze` (AI Draft + RAG Audit over `CALL_LLM_MODEL`), protected by the `SICWO API` ORDS role. |
| 5 | `05-sicwo-privileges-rls.sql` | `ADMIN` (DBMS_RLS + `CEPHISSO_PERMISSIONS`) | Create `CREATE_/READ_/UPDATE_/DELETE_SICWO_*` privileges, per-table access functions, and context-sensitive RLS policies. Then grant the privileges to the sphere's operator role. |

## Post-deploy checklist

1. **`05` role grant** — edit the second anonymous block in `05-sicwo-privileges-rls.sql`
   and set `v_role_id` to the `CEPHISSO_ROLES.ID` your Sulphur operators hold,
   then re-run that block. `SICWO_STAGE_DEFS` reads are intentionally open
   (the 12-stage template is global, tenant `0`).
2. **OAuth role** — grant the `SICWO API` ORDS role to the OAuth client / JWT
   profile the SPA uses so `POST /v1/sicwo/ai/analyze` authorizes (the AutoREST
   objects already require `p_auto_rest_auth`).
3. **LLM deployment** — the AI handler auto-selects a
   `CRBN_TECH.LLM_MODEL_DEPLOYMENTS` row for the tenant (falling back to any).
   Confirm at least one deployment exists.
4. **Workflow roles** — SICWO workflow roles (`SICWO_LEADERSHIP`, `SICWO_PM`,
   `SICWO_LEGAL`, `SICWO_FINANCE`) are stored in `SICWO_ROLE_ASSIGNMENTS` and
   managed from the app's Admin → Roles page; they layer on top of the base
   `admin`/`user` access resolved from the sphere roster.

## Notes

- Item routes (`PATCH`/`DELETE /<alias>/{id}`) key on the numeric `ID`; the
  frontend mappers use `ID` as the external id and keep `UUID` as a business key.
- All mutations and AI actions are written to `SICWO_AUDIT_LOG` from the app so a
  campaign is reconstructable end-to-end.
