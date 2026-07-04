-- ============================================================================
-- SICWO · 03 · ORDS resource module  (mirrors the working PSOT module)
-- ============================================================================
-- Run as the schema owner (CEPHISSO_SYSTEM) after 01-sicwo-tables.sql and
-- 02-sicwo-seed-stage-defs.sql. Exposes the SICWO tables under
--   /ords/cephisso_system/v1/sicwo/...
--
-- Why a resource MODULE (not AutoREST):
--   * The sibling platform APIs (crbn-elements @ /v1, account-management @
--     /v2/account-management, psot.v1 @ /v1/psot) are ORDS resource MODULES
--     with a base_path. AutoREST object aliases are a single path segment and
--     cannot produce a '/v1/sicwo/...' namespace, and AutoREST auth
--     (p_auto_rest_auth) is NOT satisfied by the app's Auth0 JWT scope — which
--     is why the earlier AutoREST attempt returned 401 on a valid token.
--   * This module is secured with the SAME privilege the sibling modules use
--     ('jwt.dev.cephisso.api', == the VITE_AUTH0_SCOPE token scope), so the
--     app's existing bearer token authorizes it unchanged.
--
-- Conventions (per resource keyed by the UUID business key):
--   GET    /v1/sicwo/{resource}        list  (?q= filter, ?limit/?offset paging)
--   POST   /v1/sicwo/{resource}        create
--   GET    /v1/sicwo/{resource}/{id}   read by UUID
--   PUT    /v1/sicwo/{resource}/{id}   replace
--   PATCH  /v1/sicwo/{resource}/{id}   merge-update
--   DELETE /v1/sicwo/{resource}/{id}   delete by UUID
--
-- GET handlers use 'json/collection' / 'json/item' (implicit {items,hasMore,
-- limit,offset,links} envelope + ?q= filter). Writes route through the generic
-- CEPHISSO_SYSTEM.SICWO_REST package (column-aware INSERT/merge-UPDATE from the
-- JSON body). Plus: access/admins|users rosters and the ai/analyze handler.
-- ============================================================================

-- 0. Guard: DEFINE_MODULE has no schema arg — it always targets the connected
--    schema. Running as ADMIN would publish under /ords/admin/. Fail loudly.
BEGIN
  IF SYS_CONTEXT('USERENV', 'SESSION_USER') != 'CEPHISSO_SYSTEM' THEN
    RAISE_APPLICATION_ERROR(-20001,
      'Connect as CEPHISSO_SYSTEM before running this script. Connected user is '
      || SYS_CONTEXT('USERENV', 'SESSION_USER'));
  END IF;
END;
/

-- 1. Ensure the schema is REST-enabled (idempotent).
DECLARE
  l_count NUMBER;
BEGIN
  SELECT COUNT(*) INTO l_count FROM USER_ORDS_SCHEMAS WHERE PARSING_SCHEMA = 'CEPHISSO_SYSTEM';
  IF l_count = 0 THEN
    ORDS.ENABLE_SCHEMA(
      p_enabled             => TRUE,
      p_schema              => 'CEPHISSO_SYSTEM',
      p_url_mapping_type    => 'BASE_PATH',
      p_url_mapping_pattern => 'cephisso_system',
      p_auto_rest_auth      => TRUE);
    COMMIT;
  END IF;
END;
/

-- ---------------------------------------------------------------------------
-- 1b. Generic JSON-driven DML helper used by the write handlers.
--     The SPA sends snake_case JSON whose keys equal the table column names,
--     and PATCH bodies are partial. Introspects the target table and only
--     touches columns present in the payload:
--       * identity PK (ID) is never written,
--       * CREATED_ON / LAST_UPDATED_ON are left to defaults + the update
--         trigger,
--       * CEPHISSO_PLATFORM_ACCOUNTS_ID is set from the tenant header when not
--         supplied,
--       * native JSON columns capture objects/arrays via JSON_QUERY, CLOB via
--         RETURNING CLOB, NUMBER via RETURNING NUMBER, DATE/TIMESTAMP coerced
--         from ISO strings, others scalar.
--     Item operations are keyed on the UUID business key.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE PACKAGE CEPHISSO_SYSTEM.SICWO_REST AS
  FUNCTION insert_row(p_table IN VARCHAR2, p_body IN CLOB, p_tenant IN VARCHAR2 DEFAULT NULL)
    RETURN VARCHAR2;
  PROCEDURE update_row(p_table IN VARCHAR2, p_uuid IN VARCHAR2, p_body IN CLOB);
  FUNCTION row_json(p_table IN VARCHAR2, p_uuid IN VARCHAR2) RETURN CLOB;
END SICWO_REST;
/

CREATE OR REPLACE PACKAGE BODY CEPHISSO_SYSTEM.SICWO_REST AS

  FUNCTION value_expr(p_column IN VARCHAR2, p_data_type IN VARCHAR2) RETURN VARCHAR2 IS
    l_path VARCHAR2(4000) := '''$.' || LOWER(p_column) || '''';
  BEGIN
    IF p_data_type = 'JSON' THEN
      RETURN 'JSON_QUERY(:body, ' || l_path || ')';
    ELSIF p_data_type = 'CLOB' THEN
      RETURN 'JSON_VALUE(:body, ' || l_path || ' RETURNING CLOB)';
    ELSIF p_data_type = 'NUMBER' THEN
      RETURN 'JSON_VALUE(:body, ' || l_path || ' RETURNING NUMBER)';
    ELSIF p_data_type = 'DATE' THEN
      -- DEFAULT ... ON CONVERSION ERROR must follow the input expr, before fmt.
      RETURN 'TO_DATE(SUBSTR(JSON_VALUE(:body, ' || l_path
          || ' RETURNING VARCHAR2(4000)), 1, 10) DEFAULT NULL ON CONVERSION ERROR, ''YYYY-MM-DD'')';
    ELSIF p_data_type LIKE 'TIMESTAMP%' THEN
      -- Try full ISO-8601 (…THH24:MI:SS.FF3Z), then fall back to the date part.
      -- DEFAULT ... ON CONVERSION ERROR must follow the input expr, before fmt.
      RETURN 'COALESCE('
          || 'TO_TIMESTAMP_TZ(JSON_VALUE(:body, ' || l_path
          || ' RETURNING VARCHAR2(4000)) DEFAULT NULL ON CONVERSION ERROR, ''YYYY-MM-DD"T"HH24:MI:SS.FF3"Z"''), '
          || 'TO_TIMESTAMP_TZ(SUBSTR(JSON_VALUE(:body, ' || l_path
          || ' RETURNING VARCHAR2(4000)), 1, 10) DEFAULT NULL ON CONVERSION ERROR, ''YYYY-MM-DD''))';
    END IF;
    RETURN 'JSON_VALUE(:body, ' || l_path || ' RETURNING VARCHAR2(4000))';
  END value_expr;

  FUNCTION insert_row(p_table IN VARCHAR2, p_body IN CLOB, p_tenant IN VARCHAR2 DEFAULT NULL)
    RETURN VARCHAR2
  IS
    l_obj        JSON_OBJECT_T := JSON_OBJECT_T.parse(p_body);
    l_cols       VARCHAR2(8000);
    l_vals       VARCHAR2(16000);
    l_stmt       VARCHAR2(24000);
    l_cur        INTEGER;
    l_rows       INTEGER;
    l_uuid       VARCHAR2(64);
    l_has_tenant BOOLEAN := FALSE;
    l_use_tenant BOOLEAN := FALSE;
  BEGIN
    FOR c IN (
      SELECT atc.column_name, atc.data_type
        FROM all_tab_columns atc
       WHERE atc.owner = 'CEPHISSO_SYSTEM'
         AND atc.table_name = p_table
         AND atc.column_name NOT IN ('CREATED_ON', 'LAST_UPDATED_ON')
         AND atc.column_name NOT IN (
               SELECT aic.column_name FROM all_tab_identity_cols aic
                WHERE aic.owner = 'CEPHISSO_SYSTEM' AND aic.table_name = p_table)
       ORDER BY atc.column_id
    ) LOOP
      IF c.column_name = 'CEPHISSO_PLATFORM_ACCOUNTS_ID' THEN l_has_tenant := TRUE; END IF;
      IF l_obj.has(LOWER(c.column_name)) THEN
        l_cols := l_cols || CASE WHEN l_cols IS NULL THEN '' ELSE ',' END || c.column_name;
        l_vals := l_vals || CASE WHEN l_vals IS NULL THEN '' ELSE ',' END
                || value_expr(c.column_name, c.data_type);
      END IF;
    END LOOP;

    IF l_has_tenant AND p_tenant IS NOT NULL AND NOT l_obj.has('cephisso_platform_accounts_id') THEN
      l_cols := l_cols || ',CEPHISSO_PLATFORM_ACCOUNTS_ID';
      l_vals := l_vals || ',:tenant';
      l_use_tenant := TRUE;
    END IF;

    IF l_cols IS NULL THEN
      RAISE_APPLICATION_ERROR(-20002, 'No writable columns matched the request body.');
    END IF;

    l_stmt := 'INSERT INTO CEPHISSO_SYSTEM.' || p_table || ' (' || l_cols || ') VALUES (' || l_vals || ')';
    l_cur := DBMS_SQL.OPEN_CURSOR;
    DBMS_SQL.PARSE(l_cur, l_stmt, DBMS_SQL.NATIVE);
    DBMS_SQL.BIND_VARIABLE(l_cur, 'body', p_body);
    IF l_use_tenant THEN DBMS_SQL.BIND_VARIABLE(l_cur, 'tenant', TO_NUMBER(p_tenant)); END IF;
    l_rows := DBMS_SQL.EXECUTE(l_cur);
    DBMS_SQL.CLOSE_CURSOR(l_cur);
    COMMIT;

    IF l_obj.has('uuid') THEN l_uuid := l_obj.get_String('uuid'); END IF;
    RETURN l_uuid;
  END insert_row;

  PROCEDURE update_row(p_table IN VARCHAR2, p_uuid IN VARCHAR2, p_body IN CLOB)
  IS
    l_obj  JSON_OBJECT_T := JSON_OBJECT_T.parse(p_body);
    l_set  VARCHAR2(24000);
    l_stmt VARCHAR2(24000);
    l_cur  INTEGER;
    l_rows INTEGER;
  BEGIN
    FOR c IN (
      SELECT atc.column_name, atc.data_type
        FROM all_tab_columns atc
       WHERE atc.owner = 'CEPHISSO_SYSTEM'
         AND atc.table_name = p_table
         AND atc.column_name NOT IN ('ID', 'UUID', 'CREATED_ON', 'CREATED_BY', 'LAST_UPDATED_ON')
         AND atc.column_name NOT IN (
               SELECT aic.column_name FROM all_tab_identity_cols aic
                WHERE aic.owner = 'CEPHISSO_SYSTEM' AND aic.table_name = p_table)
       ORDER BY atc.column_id
    ) LOOP
      IF l_obj.has(LOWER(c.column_name)) THEN
        l_set := l_set || CASE WHEN l_set IS NULL THEN '' ELSE ',' END
               || c.column_name || ' = ' || value_expr(c.column_name, c.data_type);
      END IF;
    END LOOP;

    IF l_set IS NULL THEN RETURN; END IF;

    l_stmt := 'UPDATE CEPHISSO_SYSTEM.' || p_table || ' SET ' || l_set || ' WHERE UUID = :row_uuid';
    l_cur := DBMS_SQL.OPEN_CURSOR;
    DBMS_SQL.PARSE(l_cur, l_stmt, DBMS_SQL.NATIVE);
    DBMS_SQL.BIND_VARIABLE(l_cur, 'body', p_body);
    DBMS_SQL.BIND_VARIABLE(l_cur, 'row_uuid', p_uuid);
    l_rows := DBMS_SQL.EXECUTE(l_cur);
    DBMS_SQL.CLOSE_CURSOR(l_cur);
    COMMIT;
  END update_row;

  -- Best-effort row echo for write handlers. The write has already COMMITted by
  -- the time this runs, so a read-back/serialization hiccup must NEVER surface
  -- as a failed write. Any error (incl. NO_DATA_FOUND) returns NULL and the
  -- caller falls back to a minimal body — the client refetches canonically.
  FUNCTION row_json(p_table IN VARCHAR2, p_uuid IN VARCHAR2) RETURN CLOB IS
    l_json CLOB;
  BEGIN
    EXECUTE IMMEDIATE
      'SELECT JSON_OBJECT(* RETURNING CLOB) FROM CEPHISSO_SYSTEM.' || p_table || ' WHERE UUID = :row_uuid'
      INTO l_json USING p_uuid;
    RETURN l_json;
  EXCEPTION
    WHEN OTHERS THEN RETURN NULL;
  END row_json;

END SICWO_REST;
/

-- ---------------------------------------------------------------------------
-- 2. Define the module at /v1/sicwo/ (drop first so the script is re-runnable).
-- ---------------------------------------------------------------------------
-- Drop by URI PREFIX (not just by name): a prior partial run can leave a
-- module owning '/v1/sicwo/' under a stale name, which would make DEFINE_MODULE
-- fail on ORDS_UNIQUE_PREFIX_UC. Remove every module on this base path (and the
-- expected name) so this whole script is safely re-runnable.
BEGIN
  FOR m IN (
    SELECT name FROM USER_ORDS_MODULES
     WHERE uri_prefix = '/v1/sicwo/' OR name = 'sicwo.v1'
  ) LOOP
    BEGIN
      ORDS.DELETE_MODULE(p_module_name => m.name);
    EXCEPTION WHEN OTHERS THEN NULL;
    END;
  END LOOP;
  COMMIT;
END;
/

-- Remove leftovers from the SUPERSEDED db/04 (module 'dev.cephisso.sicwo').
-- That script secured a PATTERN privilege — 'sicwo.api.access' over pattern
-- '/v1/sicwo/*', requiring an ORDS role 'SICWO API'. A pattern-scoped privilege
-- keeps guarding EVERY '/v1/sicwo/*' route even after its module is dropped, so
-- it shadows this module and returns 401 for tokens that only carry the
-- 'jwt.dev.cephisso.api' scope (i.e. every normal app token). Delete it so
-- '/v1/sicwo/' is governed solely by the shared scope-privilege below.
BEGIN
  ORDS.DELETE_PRIVILEGE(p_name => 'sicwo.api.access');
EXCEPTION WHEN OTHERS THEN NULL;
END;
/
BEGIN
  ORDS.DELETE_ROLE(p_role_name => 'SICWO API');
EXCEPTION WHEN OTHERS THEN NULL;
END;
/

BEGIN
  ORDS.DEFINE_MODULE(
    p_module_name    => 'sicwo.v1',
    p_base_path      => '/v1/sicwo/',
    p_items_per_page => 25,
    p_status         => 'PUBLISHED',
    p_comments       => 'SICWO — Sulphur campaign workflow resources');

  -- 2a. CRUD resources. Every SICWO table carries a UUID business key.
  FOR rec IN (
    SELECT 'campaigns'          AS alias, 'SICWO_CAMPAIGNS'          AS tbl FROM dual UNION ALL
    SELECT 'stage-defs',              'SICWO_STAGE_DEFS'                    FROM dual UNION ALL
    SELECT 'campaign-stages',         'SICWO_CAMPAIGN_STAGES'               FROM dual UNION ALL
    SELECT 'creators',                'SICWO_CREATORS'                      FROM dual UNION ALL
    SELECT 'campaign-creators',       'SICWO_CAMPAIGN_CREATORS'             FROM dual UNION ALL
    SELECT 'outreach',                'SICWO_OUTREACH'                      FROM dual UNION ALL
    SELECT 'offers',                  'SICWO_OFFERS'                        FROM dual UNION ALL
    SELECT 'contracts',               'SICWO_CONTRACTS'                     FROM dual UNION ALL
    SELECT 'content-assets',          'SICWO_CONTENT_ASSETS'                FROM dual UNION ALL
    SELECT 'analytics',               'SICWO_ANALYTICS'                     FROM dual UNION ALL
    SELECT 'payments',                'SICWO_PAYMENTS'                      FROM dual UNION ALL
    SELECT 'tasks',                   'SICWO_TASKS'                         FROM dual UNION ALL
    SELECT 'approvals',               'SICWO_APPROVALS'                     FROM dual UNION ALL
    SELECT 'ai-analyses',             'SICWO_AI_ANALYSES'                   FROM dual UNION ALL
    SELECT 'audit-log',               'SICWO_AUDIT_LOG'                     FROM dual UNION ALL
    SELECT 'rule-checks',             'SICWO_RULE_CHECKS'                   FROM dual UNION ALL
    SELECT 'entity-files',            'SICWO_ENTITY_FILES'                  FROM dual UNION ALL
    SELECT 'role-assignments',        'SICWO_ROLE_ASSIGNMENTS'              FROM dual
  ) LOOP
    -- Collection: GET (list) + POST (create)
    ORDS.DEFINE_TEMPLATE(p_module_name => 'sicwo.v1', p_pattern => rec.alias);

    ORDS.DEFINE_HANDLER(
      p_module_name => 'sicwo.v1', p_pattern => rec.alias, p_method => 'GET',
      p_source_type => 'json/collection',
      p_source      => 'SELECT * FROM CEPHISSO_SYSTEM.' || rec.tbl);

    ORDS.DEFINE_HANDLER(
      p_module_name   => 'sicwo.v1', p_pattern => rec.alias, p_method => 'POST',
      p_source_type   => ORDS.source_type_plsql, p_mimes_allowed => 'application/json',
      p_source        =>
        'DECLARE l_uuid VARCHAR2(64); BEGIN '
        || 'l_uuid := CEPHISSO_SYSTEM.SICWO_REST.insert_row(''' || rec.tbl || ''', :body_text, :tenant); '
        || ':status_code := 201; '
        || 'htp.p(NVL(CEPHISSO_SYSTEM.SICWO_REST.row_json(''' || rec.tbl || ''', l_uuid), ''{"status":"created"}'')); END;');

    ORDS.DEFINE_PARAMETER(
      p_module_name => 'sicwo.v1', p_pattern => rec.alias, p_method => 'POST',
      p_name => 'X-Platform-Accounts-Id', p_bind_variable_name => 'tenant',
      p_source_type => 'HEADER', p_access_method => 'IN', p_param_type => 'STRING');

    -- Item: GET / PUT / PATCH / DELETE keyed on UUID
    ORDS.DEFINE_TEMPLATE(p_module_name => 'sicwo.v1', p_pattern => rec.alias || '/:id');

    ORDS.DEFINE_HANDLER(
      p_module_name => 'sicwo.v1', p_pattern => rec.alias || '/:id', p_method => 'GET',
      p_source_type => 'json/item',
      p_source      => 'SELECT * FROM CEPHISSO_SYSTEM.' || rec.tbl || ' WHERE UUID = :id');

    ORDS.DEFINE_HANDLER(
      p_module_name   => 'sicwo.v1', p_pattern => rec.alias || '/:id', p_method => 'PUT',
      p_source_type   => ORDS.source_type_plsql, p_mimes_allowed => 'application/json',
      p_source        =>
        'BEGIN CEPHISSO_SYSTEM.SICWO_REST.update_row(''' || rec.tbl || ''', :id, :body_text); '
        || ':status_code := 200; '
        || 'htp.p(NVL(CEPHISSO_SYSTEM.SICWO_REST.row_json(''' || rec.tbl || ''', :id), ''{"status":"updated"}'')); END;');

    ORDS.DEFINE_HANDLER(
      p_module_name   => 'sicwo.v1', p_pattern => rec.alias || '/:id', p_method => 'PATCH',
      p_source_type   => ORDS.source_type_plsql, p_mimes_allowed => 'application/json',
      p_source        =>
        'BEGIN CEPHISSO_SYSTEM.SICWO_REST.update_row(''' || rec.tbl || ''', :id, :body_text); '
        || ':status_code := 200; '
        || 'htp.p(NVL(CEPHISSO_SYSTEM.SICWO_REST.row_json(''' || rec.tbl || ''', :id), ''{"status":"updated"}'')); END;');

    ORDS.DEFINE_HANDLER(
      p_module_name => 'sicwo.v1', p_pattern => rec.alias || '/:id', p_method => 'DELETE',
      p_source_type => ORDS.source_type_plsql,
      p_source      => 'BEGIN DELETE FROM CEPHISSO_SYSTEM.' || rec.tbl || ' WHERE UUID = :id; :status_code := 204; END;');
  END LOOP;

  -- -------------------------------------------------------------------------
  -- 2b. Base-access rosters (read-only). EXPLICIT access model (mirrors PSOT's
  --     PSOT_ADMIN/PSOT_USER): only users granted a SICWO role for the sphere
  --     can enter the app. Bound from ?account_id (SPA passes VITE_SPHERE_ID).
  --       access/users  -> holders of SICWO_USER   (base 'user')
  --       access/admins -> holders of SICWO_ADMIN  (base 'admin')
  --     The SICWO_ADMIN / SICWO_USER roles are created + granted in db/04.
  -- -------------------------------------------------------------------------
  FOR rec IN (
    SELECT 'access/admins' AS pat, 'SICWO_ADMIN' AS machine FROM dual UNION ALL
    SELECT 'access/users',         'SICWO_USER'              FROM dual
  ) LOOP
    ORDS.DEFINE_TEMPLATE(p_module_name => 'sicwo.v1', p_pattern => rec.pat);
    ORDS.DEFINE_HANDLER(
      p_module_name => 'sicwo.v1', p_pattern => rec.pat, p_method => 'GET',
      p_source_type => 'json/collection',
      p_source      =>
        'SELECT DISTINCT CPU.* '
        || 'FROM CEPHISSO_PERMISSIONS.CEPHISSO_PLATFORM_USERS CPU '
        || 'JOIN CEPHISSO_PERMISSIONS.CEPHISSO_ROLE_ASSIGNMENT CRA '
        || '  ON CRA.CEPHISSO_PLATFORM_USERS_ID = CPU.ID '
        || ' AND CRA.CEPHISSO_PLATFORM_ACCOUNTS_ID = CPU.CEPHISSO_PLATFORM_ACCOUNTS_ID '
        || 'JOIN CEPHISSO_PERMISSIONS.CEPHISSO_ROLES CR ON CR.ID = CRA.CEPHISSO_ROLES_ID '
        || 'WHERE CPU.CEPHISSO_PLATFORM_ACCOUNTS_ID = :account_id '
        || '  AND CR.MACHINE_NAME = ''' || rec.machine || '''');
  END LOOP;

  -- -------------------------------------------------------------------------
  -- 2c. AI orchestration: POST /v1/sicwo/ai/analyze (AI Draft + RAG Audit).
  --     Assembles criteria + context + vectorized source files, calls
  --     CALL_LLM_MODEL, persists to SICWO_AI_ANALYSES (status='draft', human-
  --     gated), and echoes the row (shape consumed by mapAnalysis).
  -- -------------------------------------------------------------------------
  ORDS.DEFINE_TEMPLATE(p_module_name => 'sicwo.v1', p_pattern => 'ai/analyze');
  ORDS.DEFINE_HANDLER(
    p_module_name   => 'sicwo.v1', p_pattern => 'ai/analyze', p_method => 'POST',
    p_source_type   => ORDS.source_type_plsql, p_mimes_allowed => 'application/json',
    p_source        => q'~
DECLARE
  l_body     CLOB           := :body_text;
  l_uuid     VARCHAR2(64)   := JSON_VALUE(l_body, '$.uuid');
  l_campaign VARCHAR2(64)   := JSON_VALUE(l_body, '$.campaign_id');
  l_stage    NUMBER         := JSON_VALUE(l_body, '$.stage_no' RETURNING NUMBER);
  l_type     VARCHAR2(60)   := JSON_VALUE(l_body, '$.analysis_type');
  l_criteria CLOB           := JSON_VALUE(l_body, '$.input_criteria' RETURNING CLOB);
  l_srcs     CLOB           := JSON_QUERY(l_body, '$.source_refs');
  l_ctx      CLOB           := JSON_QUERY(l_body, '$.context_data');
  l_tenant   NUMBER;
  l_dep      NUMBER;
  l_rag      CLOB := EMPTY_CLOB();
  l_ftext    CLOB;
  l_prompt   CLOB;
  l_sys      CLOB;
  l_resp     CLOB;
  l_is_audit BOOLEAN := (INSTR(LOWER(l_type), 'audit') > 0);
  l_score    NUMBER;
  l_flags    CLOB;
  l_rdata    CLOB;
  l_new_uuid VARCHAR2(64);
  l_new_id   NUMBER;
  l_created  VARCHAR2(64);
BEGIN
  BEGIN l_tenant := TO_NUMBER(:tenant); EXCEPTION WHEN OTHERS THEN l_tenant := NULL; END;
  IF l_tenant IS NULL THEN
    BEGIN
      SELECT MIN(CEPHISSO_PLATFORM_ACCOUNTS_ID) INTO l_tenant
        FROM CEPHISSO_PERMISSIONS.CEPHISSO_PLATFORM_USERS
       WHERE AUTH0_USER_ID = SYS_CONTEXT('ords_ctx','auth0_id');
    EXCEPTION WHEN OTHERS THEN l_tenant := NULL; END;
  END IF;

  BEGIN
    SELECT MIN(ID) INTO l_dep FROM CRBN_TECH.LLM_MODEL_DEPLOYMENTS
     WHERE CEPHISSO_PLATFORM_ACCOUNTS_ID = l_tenant;
  EXCEPTION WHEN OTHERS THEN l_dep := NULL; END;
  IF l_dep IS NULL THEN
    BEGIN SELECT MIN(ID) INTO l_dep FROM CRBN_TECH.LLM_MODEL_DEPLOYMENTS;
    EXCEPTION WHEN OTHERS THEN l_dep := NULL; END;
  END IF;

  BEGIN
    FOR r IN (SELECT file_id FROM JSON_TABLE(l_srcs, '$[*]' COLUMNS (file_id VARCHAR2(64) PATH '$'))) LOOP
      BEGIN
        l_ftext := CEPHISSO_VECTOR_STORE.REASSEMBLE_CHUNKS(TO_NUMBER(r.file_id));
        IF l_ftext IS NOT NULL AND DBMS_LOB.GETLENGTH(l_ftext) > 0 THEN
          l_rag := l_rag || CHR(10) || '--- FILE ' || r.file_id || ' ---' || CHR(10) || l_ftext;
        END IF;
      EXCEPTION WHEN OTHERS THEN NULL; END;
    END LOOP;
  EXCEPTION WHEN OTHERS THEN NULL; END;

  IF l_is_audit THEN
    l_sys := 'You are a meticulous campaign risk and compliance auditor for the Sulphur agency. '
          || 'Evaluate the criteria against the campaign data and any file context. Respond ONLY with '
          || 'strict minified JSON of shape {"summary": string, "risk_score": integer 0-100, '
          || '"flags": [{"severity": "low|medium|high", "label": string, "detail": string}]}. '
          || 'No text outside the JSON.';
  ELSE
    l_sys := 'You are Sulphur''s campaign-ops drafting assistant. Produce a clear, well-structured, '
          || 'professional draft grounded in the supplied criteria and data. A human reviews before use.';
  END IF;

  l_prompt := 'CRITERIA / INSTRUCTIONS:' || CHR(10) || NVL(l_criteria, '') || CHR(10) || CHR(10)
           || 'CAMPAIGN / STAGE DATA (JSON):' || CHR(10) || NVL(l_ctx, '{}');
  IF DBMS_LOB.GETLENGTH(l_rag) > 0 THEN
    l_prompt := l_prompt || CHR(10) || CHR(10) || 'SOURCE FILE CONTEXT (retrieved):' || l_rag;
  END IF;

  BEGIN
    l_resp := CEPHISSO_SYSTEM.CALL_LLM_MODEL(l_tenant, l_prompt, l_dep, NULL, l_sys);
  EXCEPTION WHEN OTHERS THEN l_resp := NULL; END;

  IF l_is_audit AND l_resp IS NOT NULL THEN
    BEGIN
      l_score := TO_NUMBER(JSON_VALUE(l_resp, '$.risk_score'));
      l_flags := JSON_QUERY(l_resp, '$.flags' RETURNING CLOB);
      l_rdata := JSON_QUERY(l_resp, '$' RETURNING CLOB);
    EXCEPTION WHEN OTHERS THEN l_score := NULL; l_flags := NULL; l_rdata := NULL; END;
  END IF;

  INSERT INTO CEPHISSO_SYSTEM.SICWO_AI_ANALYSES
    (UUID, CAMPAIGN_ID, STAGE_NO, ANALYSIS_TYPE, INPUT_CRITERIA, SOURCE_REFS,
     RESULT, RESULT_DATA, RISK_SCORE, FLAGS, STATUS, CREATED_BY, CEPHISSO_PLATFORM_ACCOUNTS_ID)
  VALUES
    (NVL(l_uuid, LOWER(RAWTOHEX(SYS_GUID()))), l_campaign, l_stage, l_type, l_criteria,
     CASE WHEN l_srcs IS NULL THEN NULL ELSE JSON(l_srcs) END,
     l_resp,
     CASE WHEN l_rdata IS NULL THEN NULL ELSE JSON(l_rdata) END,
     l_score,
     CASE WHEN l_flags IS NULL THEN NULL ELSE JSON(l_flags) END,
     'draft', SYS_CONTEXT('ords_ctx','auth0_id'), l_tenant)
  RETURNING ID, UUID, TO_CHAR(CREATED_ON, 'YYYY-MM-DD"T"HH24:MI:SS') INTO l_new_id, l_new_uuid, l_created;
  COMMIT;

  :status_code := 200;
  htp.p(JSON_OBJECT(
    'id'             VALUE l_new_id,
    'uuid'           VALUE l_new_uuid,
    'campaign_id'    VALUE l_campaign,
    'stage_no'       VALUE l_stage,
    'analysis_type'  VALUE l_type,
    'input_criteria' VALUE l_criteria,
    'source_refs'    VALUE l_srcs  FORMAT JSON,
    'result'         VALUE l_resp,
    'result_data'    VALUE l_rdata FORMAT JSON,
    'risk_score'     VALUE l_score,
    'flags'          VALUE l_flags FORMAT JSON,
    'status'         VALUE 'draft',
    'created_on'     VALUE l_created
    ABSENT ON NULL RETURNING CLOB));
EXCEPTION WHEN OTHERS THEN
  :status_code := 500;
  htp.p(JSON_OBJECT('status' VALUE 'Error', 'message' VALUE SUBSTR(SQLERRM, 1, 500)));
END;
~');
  ORDS.DEFINE_PARAMETER(
    p_module_name => 'sicwo.v1', p_pattern => 'ai/analyze', p_method => 'POST',
    p_name => 'X-Platform-Accounts-Id', p_bind_variable_name => 'tenant',
    p_source_type => 'HEADER', p_access_method => 'IN', p_param_type => 'STRING');

  COMMIT;
END;
/

-- ---------------------------------------------------------------------------
-- 3. Secure the module with the SAME privilege the sibling modules use
--    ('jwt.dev.cephisso.api' == the Auth0 token scope). Additive per module,
--    so this does not disturb crbn-elements / psot.v1. Anonymous callers get
--    401; the app's bearer token authorizes. Run in every environment.
-- ---------------------------------------------------------------------------
DECLARE
  l_roles    owa.vc_arr;
  l_patterns owa.vc_arr;
  l_modules  owa.vc_arr;
BEGIN
  l_modules(1) := 'sicwo.v1';
  ORDS.DEFINE_PRIVILEGE(
    p_privilege_name => 'jwt.dev.cephisso.api',
    p_roles          => l_roles,
    p_patterns       => l_patterns,
    p_modules        => l_modules,
    p_label          => 'jwt.dev.cephisso.api',
    p_description    => 'jwt.dev.cephisso.api',
    p_comments       => NULL);
  COMMIT;
END;
/
