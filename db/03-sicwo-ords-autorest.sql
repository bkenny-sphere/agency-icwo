--------------------------------------------------------------------------------
-- SICWO · 03 · Expose SICWO_* tables via ORDS AutoREST
--
-- Run as CEPHISSO_SYSTEM (the schema that owns the tables).
-- AutoREST gives each table:
--   * collection  GET/POST   /ords/cephisso_system/<alias>
--   * item        GET/PUT/PATCH/DELETE /ords/cephisso_system/<alias>/{id}
--   * batchload, and ?q={} filtering + items/hasMore paging
-- which is exactly what src/api/ords/http.ts (fetchList / getOne / patch / delete)
-- expects. Item routes key on the numeric PK (ID); the frontend mappers use ID
-- as the external id accordingly.
--
-- Idempotent: ENABLE_OBJECT re-enables cleanly on re-run.
--------------------------------------------------------------------------------

SET SERVEROUTPUT ON SIZE UNLIMITED;

-- Ensure the schema is REST-enabled (no-op if already enabled by the platform).
BEGIN
  ORDS.ENABLE_SCHEMA(
    p_enabled             => TRUE,
    p_schema              => 'CEPHISSO_SYSTEM',
    p_url_mapping_type    => 'BASE_PATH',
    p_url_mapping_pattern => 'cephisso_system',
    p_auto_rest_auth      => TRUE);
  COMMIT;
EXCEPTION WHEN OTHERS THEN
  DBMS_OUTPUT.PUT_LINE('ENABLE_SCHEMA skipped: ' || SQLERRM);
END;
/

DECLARE
  TYPE t_map IS TABLE OF VARCHAR2(64) INDEX BY VARCHAR2(64);
  v_map t_map;
  v_alias VARCHAR2(64);
BEGIN
  -- table -> kebab alias (must match src/api/ords/config.ts resource paths)
  v_map('SICWO_CAMPAIGNS')          := 'campaigns';
  v_map('SICWO_STAGE_DEFS')         := 'stage-defs';
  v_map('SICWO_CAMPAIGN_STAGES')    := 'campaign-stages';
  v_map('SICWO_CREATORS')           := 'creators';
  v_map('SICWO_CAMPAIGN_CREATORS')  := 'campaign-creators';
  v_map('SICWO_OUTREACH')           := 'outreach';
  v_map('SICWO_OFFERS')             := 'offers';
  v_map('SICWO_CONTRACTS')          := 'contracts';
  v_map('SICWO_CONTENT_ASSETS')     := 'content-assets';
  v_map('SICWO_ANALYTICS')          := 'analytics';
  v_map('SICWO_PAYMENTS')           := 'payments';
  v_map('SICWO_TASKS')              := 'tasks';
  v_map('SICWO_APPROVALS')          := 'approvals';
  v_map('SICWO_AI_ANALYSES')        := 'ai-analyses';
  v_map('SICWO_AUDIT_LOG')          := 'audit-log';
  v_map('SICWO_RULE_CHECKS')        := 'rule-checks';
  v_map('SICWO_ENTITY_FILES')       := 'entity-files';
  v_map('SICWO_ROLE_ASSIGNMENTS')   := 'role-assignments';

  v_alias := v_map.FIRST;
  WHILE v_alias IS NOT NULL LOOP
    ORDS.ENABLE_OBJECT(
      p_enabled      => TRUE,
      p_schema       => 'CEPHISSO_SYSTEM',
      p_object       => v_alias,               -- key = table name
      p_object_type  => 'TABLE',
      p_object_alias => v_map(v_alias),         -- value = kebab alias
      p_auto_rest_auth => TRUE);
    DBMS_OUTPUT.PUT_LINE('AutoREST enabled: ' || v_alias || ' -> ' || v_map(v_alias));
    v_alias := v_map.NEXT(v_alias);
  END LOOP;
  COMMIT;
END;
/
