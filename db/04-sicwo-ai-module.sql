--------------------------------------------------------------------------------
-- SICWO · 04 · Custom ORDS module for AI orchestration (RAG + drafting)
--
-- Run as CEPHISSO_SYSTEM. Publishes:
--   POST /ords/cephisso_system/v1/sicwo/ai/analyze
-- consumed by src/api/ords/ai.ts -> runAnalysis (sicwoFnClient).
--
-- The handler assembles a prompt from the caller's criteria + structured
-- context + vectorized source files (CEPHISSO_VECTOR_STORE.REASSEMBLE_CHUNKS),
-- invokes CEPHISSO_SYSTEM.CALL_LLM_MODEL, and persists the result to
-- SICWO_AI_ANALYSES with status='draft'. A human must accept/reject before the
-- output is authoritative (enforced in the app + SICWO_APPROVALS).
--
-- Analysis types ending in "_audit" get a strict-JSON risk rubric
-- (summary/risk_score/flags) parsed into RESULT_DATA/RISK_SCORE/FLAGS;
-- all others are treated as free-form drafts stored in RESULT.
--------------------------------------------------------------------------------

SET DEFINE OFF;

DECLARE
  l_roles    OWA.VC_ARR;
  l_modules  OWA.VC_ARR;
  l_patterns OWA.VC_ARR;
BEGIN
  ORDS.DEFINE_MODULE(
      p_module_name    => 'dev.cephisso.sicwo',
      p_base_path      => '/v1/sicwo/',
      p_items_per_page => 25,
      p_status         => 'PUBLISHED',
      p_comments       => 'SICWO custom endpoints: AI orchestration (draft + RAG audit).');

  ORDS.DEFINE_TEMPLATE(
      p_module_name => 'dev.cephisso.sicwo',
      p_pattern     => 'ai/analyze',
      p_priority    => 0,
      p_etag_type   => 'HASH',
      p_comments    => 'Run an AI Draft or AI Audit (RAG) and persist to SICWO_AI_ANALYSES.');

  ORDS.DEFINE_HANDLER(
      p_module_name    => 'dev.cephisso.sicwo',
      p_pattern        => 'ai/analyze',
      p_method         => 'POST',
      p_source_type    => 'plsql/block',
      p_mimes_allowed  => 'application/json',
      p_comments       => NULL,
      p_source         =>
'DECLARE
  l_tenant       NUMBER;
  l_dep          NUMBER;
  l_rag          CLOB := EMPTY_CLOB();
  l_ftext        CLOB;
  l_prompt       CLOB;
  l_sys          CLOB;
  l_resp         CLOB;
  l_is_audit     BOOLEAN;
  l_score        NUMBER;
  l_flags        CLOB;
  l_result_data  CLOB;
  l_new_id       NUMBER;
  l_new_uuid     VARCHAR2(64);
  l_created      TIMESTAMP;
BEGIN
  -- 1) Resolve tenant: prefer the X-Platform-Accounts-Id header, else the
  --    authenticated user''s account from the directory.
  BEGIN l_tenant := TO_NUMBER(:platform_id); EXCEPTION WHEN OTHERS THEN l_tenant := NULL; END;
  IF l_tenant IS NULL THEN
    BEGIN
      SELECT MIN(CEPHISSO_PLATFORM_ACCOUNTS_ID) INTO l_tenant
      FROM CEPHISSO_PERMISSIONS.CEPHISSO_PLATFORM_USERS
      WHERE AUTH0_USER_ID = SYS_CONTEXT(''ords_ctx'',''auth0_id'');
    EXCEPTION WHEN OTHERS THEN l_tenant := NULL; END;
  END IF;

  -- 2) Pick an LLM deployment for this tenant (fallback to any).
  BEGIN
    SELECT MIN(ID) INTO l_dep FROM CRBN_TECH.LLM_MODEL_DEPLOYMENTS
    WHERE CEPHISSO_PLATFORM_ACCOUNTS_ID = l_tenant;
  EXCEPTION WHEN OTHERS THEN l_dep := NULL; END;
  IF l_dep IS NULL THEN
    BEGIN SELECT MIN(ID) INTO l_dep FROM CRBN_TECH.LLM_MODEL_DEPLOYMENTS;
    EXCEPTION WHEN OTHERS THEN l_dep := NULL; END;
  END IF;

  -- 3) Assemble RAG context from the referenced files (numeric FILES.ID).
  BEGIN
    FOR r IN (
      SELECT file_id FROM JSON_TABLE(:source_refs, ''$[*]'' COLUMNS (file_id VARCHAR2(64) PATH ''$''))
    ) LOOP
      BEGIN
        l_ftext := CEPHISSO_VECTOR_STORE.REASSEMBLE_CHUNKS(TO_NUMBER(r.file_id));
        IF l_ftext IS NOT NULL AND DBMS_LOB.GETLENGTH(l_ftext) > 0 THEN
          l_rag := l_rag || CHR(10) || ''--- FILE '' || r.file_id || '' ---'' || CHR(10) || l_ftext;
        END IF;
      EXCEPTION WHEN OTHERS THEN NULL; END;
    END LOOP;
  EXCEPTION WHEN OTHERS THEN NULL; END;

  -- 4) Choose the system prompt by mode.
  l_is_audit := (INSTR(LOWER(:analysis_type), ''audit'') > 0);
  IF l_is_audit THEN
    l_sys := ''You are a meticulous campaign risk and compliance auditor for the Sulphur agency. ''
          || ''Evaluate the criteria against the campaign data and any file context. ''
          || ''Respond ONLY with strict minified JSON of shape ''
          || ''{"summary": string, "risk_score": integer 0-100, "flags": [{"severity": "low|medium|high", "label": string, "detail": string}]}. ''
          || ''Do not include any text outside the JSON.'';
  ELSE
    l_sys := ''You are Sulphur''''s campaign-ops drafting assistant. Produce a clear, well-structured, ''
          || ''professional draft grounded in the supplied criteria and data. A human will review before use.'';
  END IF;

  -- 5) Build the prompt.
  l_prompt := ''CRITERIA / INSTRUCTIONS:'' || CHR(10) || NVL(:input_criteria, '''') || CHR(10) || CHR(10)
           || ''CAMPAIGN / STAGE DATA (JSON):'' || CHR(10) || NVL(:context_data, ''{}'');
  IF DBMS_LOB.GETLENGTH(l_rag) > 0 THEN
    l_prompt := l_prompt || CHR(10) || CHR(10) || ''SOURCE FILE CONTEXT (retrieved):'' || l_rag;
  END IF;

  -- 6) Invoke the model.
  BEGIN
    l_resp := CEPHISSO_SYSTEM.CALL_LLM_MODEL(l_tenant, l_prompt, l_dep, NULL, l_sys);
  EXCEPTION WHEN OTHERS THEN
    l_resp := NULL;
  END;

  -- 7) For audits, parse the strict-JSON rubric (best effort).
  IF l_is_audit AND l_resp IS NOT NULL THEN
    BEGIN
      l_score       := TO_NUMBER(JSON_VALUE(l_resp, ''$.risk_score''));
      l_flags       := JSON_QUERY(l_resp, ''$.flags'' RETURNING CLOB);
      l_result_data := JSON_QUERY(l_resp, ''$'' RETURNING CLOB);
    EXCEPTION WHEN OTHERS THEN
      l_score := NULL; l_flags := NULL; l_result_data := NULL;
    END;
  END IF;

  -- 8) Persist (human-gated: status = draft).
  INSERT INTO CEPHISSO_SYSTEM.SICWO_AI_ANALYSES
    (UUID, CAMPAIGN_ID, STAGE_NO, ANALYSIS_TYPE, INPUT_CRITERIA, SOURCE_REFS,
     RESULT, RESULT_DATA, RISK_SCORE, FLAGS, STATUS, CREATED_BY, CEPHISSO_PLATFORM_ACCOUNTS_ID)
  VALUES
    (NVL(:uuid, SYS_GUID()), :campaign_id, :stage_no, :analysis_type, :input_criteria,
     CASE WHEN :source_refs IS NULL THEN NULL ELSE JSON(:source_refs) END,
     l_resp,
     CASE WHEN l_result_data IS NULL THEN NULL ELSE JSON(l_result_data) END,
     l_score,
     CASE WHEN l_flags IS NULL THEN NULL ELSE JSON(l_flags) END,
     ''draft'', SYS_CONTEXT(''ords_ctx'',''auth0_id''), l_tenant)
  RETURNING ID, UUID, CREATED_ON INTO l_new_id, l_new_uuid, l_created;
  COMMIT;

  -- 9) Echo the created row (shape consumed by mapAnalysis).
  htp.p(json_object(
    ''id''             value l_new_id,
    ''uuid''           value l_new_uuid,
    ''campaign_id''    value :campaign_id,
    ''stage_no''       value :stage_no,
    ''analysis_type''  value :analysis_type,
    ''input_criteria'' value :input_criteria,
    ''source_refs''    value :source_refs,
    ''result''         value l_resp,
    ''result_data''    value l_result_data,
    ''risk_score''     value l_score,
    ''flags''          value l_flags,
    ''status''         value ''draft'',
    ''created_on''     value TO_CHAR(l_created, ''YYYY-MM-DD"T"HH24:MI:SS'')
    ABSENT ON NULL
  ));
  :status_code := 200;
EXCEPTION
  WHEN OTHERS THEN
    htp.p(json_object(''status'' value ''Error'', ''message'' value SUBSTR(SQLERRM, 1, 500)));
    :status_code := 500;
END;');

  ORDS.DEFINE_PARAMETER(
      p_module_name        => 'dev.cephisso.sicwo',
      p_pattern            => 'ai/analyze',
      p_method             => 'POST',
      p_name               => 'X-Platform-Accounts-Id',
      p_bind_variable_name => 'platform_id',
      p_source_type        => 'HEADER',
      p_param_type         => 'STRING',
      p_access_method      => 'IN',
      p_comments           => 'Tenant id (mirrors the AutoREST tenant header).');

  ------------------------------------------------------------------------------
  -- Protect the module behind an OAuth-authenticated ORDS role (same posture as
  -- the AutoREST objects, which are enabled with p_auto_rest_auth => TRUE).
  ------------------------------------------------------------------------------
  BEGIN
    ORDS.CREATE_ROLE(p_role_name => 'SICWO API');
  EXCEPTION WHEN OTHERS THEN NULL; -- already exists
  END;

  l_roles(1)    := 'SICWO API';
  l_modules(1)  := 'dev.cephisso.sicwo';
  l_patterns(1) := '/v1/sicwo/*';

  ORDS.DEFINE_PRIVILEGE(
      p_privilege_name => 'sicwo.api.access',
      p_roles          => l_roles,
      p_patterns       => l_patterns,
      p_modules        => l_modules,
      p_label          => 'SICWO API Access',
      p_description     => 'Access to SICWO custom AI orchestration endpoints.');

  COMMIT;
END;
/
