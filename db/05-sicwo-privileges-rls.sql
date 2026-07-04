--------------------------------------------------------------------------------
-- SICWO · 05 · Privileges, access functions, and RLS policies
--
-- Run as ADMIN (needs DBMS_RLS + insert into CEPHISSO_PERMISSIONS.*).
-- Mirrors the platform conventions:
--   * 08 — privilege rows CREATE_/READ_/UPDATE_/DELETE_<TABLE>.
--   * 09 — per-table access functions check_<table>_<action>_access whose
--          predicate resolves the caller's tenant via the privilege/role
--          assignment chain keyed on SYS_CONTEXT('ords_ctx','auth0_id').
--   * 11 — DBMS_RLS context-sensitive policies (create/read/update x2/delete).
--
-- Idempotent: privilege inserts are guarded, functions are CREATE OR REPLACE,
-- and policy adds swallow ORA-28101 (policy already exists).
--------------------------------------------------------------------------------

SET DEFINE OFF;
SET SERVEROUTPUT ON SIZE UNLIMITED;

DECLARE
  TYPE t_names IS TABLE OF VARCHAR2(64);
  -- Global template table (tenant 0) is world-readable; everything else is
  -- tenant + privilege gated.
  v_tables t_names := t_names(
    'SICWO_ROLE_ASSIGNMENTS','SICWO_CAMPAIGNS','SICWO_STAGE_DEFS','SICWO_CAMPAIGN_STAGES',
    'SICWO_CREATORS','SICWO_CAMPAIGN_CREATORS','SICWO_OUTREACH','SICWO_OFFERS','SICWO_CONTRACTS',
    'SICWO_CONTENT_ASSETS','SICWO_ANALYTICS','SICWO_PAYMENTS','SICWO_TASKS','SICWO_APPROVALS',
    'SICWO_AI_ANALYSES','SICWO_AUDIT_LOG','SICWO_RULE_CHECKS','SICWO_ENTITY_FILES');

  v_tab       VARCHAR2(64);
  v_pretty    VARCHAR2(128);
  v_cnt       NUMBER;

  -- Standard tenant+privilege predicate for action <ACTION> on the table.
  FUNCTION tenant_pred(p_table IN VARCHAR2, p_action IN VARCHAR2) RETURN VARCHAR2 IS
  BEGIN
    RETURN
      'cephisso_platform_accounts_id IN ('
      || ' SELECT CSCPU.CEPHISSO_PLATFORM_ACCOUNTS_ID'
      || ' FROM CEPHISSO_PERMISSIONS.CEPHISSO_PRIVILEGES CP'
      || ' INNER JOIN CEPHISSO_PERMISSIONS.CEPHISSO_PRIVILEGE_ASSIGNMENT CPA ON CP.ID=CPA.CEPHISSO_PRIVILEGES_ID'
      || ' INNER JOIN CEPHISSO_PERMISSIONS.CEPHISSO_ROLES CR ON CPA.CEPHISSO_ROLES_ID=CR.ID'
      || ' INNER JOIN CEPHISSO_PERMISSIONS.CEPHISSO_ROLE_ASSIGNMENT CRA ON CR.ID=CRA.CEPHISSO_ROLES_ID'
      || ' INNER JOIN CEPHISSO_PERMISSIONS.CEPHISSO_PLATFORM_USERS CSCPU'
      || '   ON CRA.CEPHISSO_PLATFORM_USERS_ID=CSCPU.ID'
      || '  AND CSCPU.CEPHISSO_PLATFORM_ACCOUNTS_ID=CRA.CEPHISSO_PLATFORM_ACCOUNTS_ID'
      || ' WHERE CSCPU.AUTH0_USER_ID=SYS_CONTEXT(''ords_ctx'',''auth0_id'')'
      || '   AND (CSCPU.BLOCKED = 0 OR CSCPU.BLOCKED IS NULL)'
      || '   AND CP.MACHINE_NAME=''' || p_action || '_' || p_table || ''')';
  END;

  -- Create one access function.  Global-template reads are open (1=1).
  PROCEDURE mk_fn(p_table IN VARCHAR2, p_action IN VARCHAR2) IS
    v_fn   VARCHAR2(200) := 'check_' || LOWER(p_table) || '_' ||
                            CASE p_action WHEN 'CREATE' THEN 'create'
                                          WHEN 'READ'   THEN 'read'
                                          WHEN 'UPDATE' THEN 'update'
                                          ELSE 'delete' END || '_access';
    v_pred VARCHAR2(4000);
    v_sql  CLOB;
  BEGIN
    IF p_table = 'SICWO_STAGE_DEFS' AND p_action = 'READ' THEN
      v_pred := '1=1'; -- global 12-stage template readable by all authenticated users
    ELSE
      v_pred := tenant_pred(p_table, p_action);
    END IF;

    v_sql :=
      'CREATE OR REPLACE FUNCTION CEPHISSO_SYSTEM.' || v_fn || '(' ||
      ' schema_p IN VARCHAR2, table_p IN VARCHAR2) RETURN VARCHAR2 AS' ||
      ' access_pred VARCHAR2(4000) := ''1=2'';' ||
      ' BEGIN access_pred := ''' || REPLACE(v_pred, '''', '''''') || ''';' ||
      ' RETURN access_pred;' ||
      ' EXCEPTION WHEN OTHERS THEN RETURN ''1=2''; END;';
    EXECUTE IMMEDIATE v_sql;
  END;

  PROCEDURE add_policy(p_table IN VARCHAR2, p_policy IN VARCHAR2, p_fn IN VARCHAR2,
                       p_stmt IN VARCHAR2, p_upd_check IN BOOLEAN DEFAULT FALSE) IS
  BEGIN
    DBMS_RLS.ADD_POLICY(
      object_schema   => 'CEPHISSO_SYSTEM',
      object_name     => p_table,
      policy_name     => p_policy,
      function_schema => 'CEPHISSO_SYSTEM',
      policy_function => p_fn,
      statement_types => p_stmt,
      update_check    => p_upd_check,
      policy_type     => DBMS_RLS.CONTEXT_SENSITIVE,
      namespace       => 'ords_ctx',
      attribute       => 'auth0_id');
  EXCEPTION
    WHEN OTHERS THEN IF SQLCODE = -28101 THEN NULL; ELSE RAISE; END IF; -- already exists
  END;
BEGIN
  FOR i IN 1 .. v_tables.COUNT LOOP
    v_tab := v_tables(i);
    v_pretty := INITCAP(REPLACE(v_tab, '_', ' '));

    ------------------------------------------------------------------------
    -- 1) Privileges (idempotent).
    ------------------------------------------------------------------------
    FOR a IN (SELECT column_value AS act FROM TABLE(sys.odcivarchar2list('CREATE','READ','UPDATE','DELETE'))) LOOP
      SELECT COUNT(*) INTO v_cnt FROM CEPHISSO_PERMISSIONS.CEPHISSO_PRIVILEGES
       WHERE MACHINE_NAME = a.act || '_' || v_tab;
      IF v_cnt = 0 THEN
        INSERT INTO CEPHISSO_PERMISSIONS.CEPHISSO_PRIVILEGES (title, machine_name, description)
        VALUES (INITCAP(a.act) || ' ' || v_pretty, a.act || '_' || v_tab,
                'Allows the user to ' || LOWER(a.act) || ' a record of type: ' || v_pretty);
      END IF;
    END LOOP;

    ------------------------------------------------------------------------
    -- 2) Access functions.
    ------------------------------------------------------------------------
    mk_fn(v_tab, 'CREATE');
    mk_fn(v_tab, 'READ');
    mk_fn(v_tab, 'UPDATE');
    mk_fn(v_tab, 'DELETE');

    ------------------------------------------------------------------------
    -- 3) RLS policies (context-sensitive, ords_ctx.auth0_id).
    ------------------------------------------------------------------------
    add_policy(v_tab, v_tab || '_CREATE_POLICY',        'check_' || LOWER(v_tab) || '_create_access', 'INSERT', TRUE);
    add_policy(v_tab, v_tab || '_READ_POLICY',          'check_' || LOWER(v_tab) || '_read_access',   'SELECT');
    add_policy(v_tab, v_tab || '_UPDATE_POLICY_BEFORE', 'check_' || LOWER(v_tab) || '_update_access', 'UPDATE');
    add_policy(v_tab, v_tab || '_UPDATE_POLICY_AFTER',  'check_' || LOWER(v_tab) || '_update_access', 'UPDATE', TRUE);
    add_policy(v_tab, v_tab || '_DELETE_POLICY',        'check_' || LOWER(v_tab) || '_delete_access', 'DELETE');

    DBMS_OUTPUT.PUT_LINE('Secured ' || v_tab);
  END LOOP;
  COMMIT;
END;
/

--------------------------------------------------------------------------------
-- Grant the SICWO privileges to Sulphur's tenant roles.
--
-- Role ids are environment-specific. Set :sphere_admin_role_id to the sphere's
-- admin/leadership role (the role that should be able to operate SICWO) and run.
-- Repeat / adjust to grant a narrower set (e.g. read-only) to other roles.
--------------------------------------------------------------------------------
DECLARE
  -- >>> EDIT ME: the CEPHISSO_ROLES.ID that SICWO operators hold in the sphere.
  v_role_id NUMBER := NULL;
  TYPE t_names IS TABLE OF VARCHAR2(64);
  v_tables t_names := t_names(
    'SICWO_ROLE_ASSIGNMENTS','SICWO_CAMPAIGNS','SICWO_STAGE_DEFS','SICWO_CAMPAIGN_STAGES',
    'SICWO_CREATORS','SICWO_CAMPAIGN_CREATORS','SICWO_OUTREACH','SICWO_OFFERS','SICWO_CONTRACTS',
    'SICWO_CONTENT_ASSETS','SICWO_ANALYTICS','SICWO_PAYMENTS','SICWO_TASKS','SICWO_APPROVALS',
    'SICWO_AI_ANALYSES','SICWO_AUDIT_LOG','SICWO_RULE_CHECKS','SICWO_ENTITY_FILES');
  v_priv_id NUMBER;
  v_cnt     NUMBER;
BEGIN
  IF v_role_id IS NULL THEN
    DBMS_OUTPUT.PUT_LINE('Skipped role grants: set v_role_id to the sphere role id first.');
    RETURN;
  END IF;
  FOR i IN 1 .. v_tables.COUNT LOOP
    FOR a IN (SELECT column_value AS act FROM TABLE(sys.odcivarchar2list('CREATE','READ','UPDATE','DELETE'))) LOOP
      SELECT ID INTO v_priv_id FROM CEPHISSO_PERMISSIONS.CEPHISSO_PRIVILEGES
       WHERE MACHINE_NAME = a.act || '_' || v_tables(i);
      SELECT COUNT(*) INTO v_cnt FROM CEPHISSO_PERMISSIONS.CEPHISSO_PRIVILEGE_ASSIGNMENT
       WHERE CEPHISSO_ROLES_ID = v_role_id AND CEPHISSO_PRIVILEGES_ID = v_priv_id;
      IF v_cnt = 0 THEN
        INSERT INTO CEPHISSO_PERMISSIONS.CEPHISSO_PRIVILEGE_ASSIGNMENT (description, cephisso_roles_id, cephisso_privileges_id)
        VALUES ('SICWO: grant ' || a.act || ' ' || v_tables(i), v_role_id, v_priv_id);
      END IF;
    END LOOP;
  END LOOP;
  COMMIT;
END;
/
