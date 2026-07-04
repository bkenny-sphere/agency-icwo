-- ============================================================================
-- SICWO · 04 · Base-access roles (SICWO_ADMIN / SICWO_USER) + grant
-- ============================================================================
-- Run as CEPHISSO_SYSTEM (needs INSERT on the CEPHISSO_PERMISSIONS.* base
-- tables — same grants the platform's own role scripts use).
--
-- EXPLICIT access model (mirrors the PSOT PSOT_ADMIN/PSOT_USER pattern): only
-- users who hold a SICWO role for a sphere can enter the app. The db/03
-- access/admins|users handlers resolve exactly these two machine roles:
--   SICWO_ADMIN -> base 'admin'   (full app + Admin ▸ Roles & Access)
--   SICWO_USER  -> base 'user'    (day-to-day campaign ops)
-- Workflow tiers (leadership/pm/legal/finance) are layered separately from the
-- in-app Admin ▸ Roles page (SICWO_ROLE_ASSIGNMENTS) and do NOT grant access.
-- ============================================================================
SET SERVEROUTPUT ON

-- ---------------------------------------------------------------------------
-- 1. Create the two roles once (global scope, CEPHISSO_PLATFORM_ACCOUNTS_ID=0,
--    exactly like the OOTB ADMINISTRATOR/READ-WRITE roles in 1-Database/08).
--    Idempotent: skips a role whose MACHINE_NAME already exists.
-- ---------------------------------------------------------------------------
DECLARE
  v_cnt NUMBER;
BEGIN
  FOR r IN (
    SELECT 'SICWO_ADMIN' AS mn, 'SICWO Admin' AS tt,
           'Full access to the SICWO campaign-ops app, including Roles & Access.' AS ds FROM dual
    UNION ALL
    SELECT 'SICWO_USER', 'SICWO User',
           'Base access to the SICWO campaign-ops app.' FROM dual
  ) LOOP
    SELECT COUNT(*) INTO v_cnt
      FROM CEPHISSO_PERMISSIONS.CEPHISSO_ROLES
     WHERE machine_name = r.mn;
    IF v_cnt = 0 THEN
      INSERT INTO CEPHISSO_PERMISSIONS.CEPHISSO_ROLES
        (title, machine_name, description, CEPHISSO_PLATFORM_ACCOUNTS_ID)
        VALUES (r.tt, r.mn, r.ds, 0);
      DBMS_OUTPUT.PUT_LINE('Created role ' || r.mn);
    ELSE
      DBMS_OUTPUT.PUT_LINE('Role ' || r.mn || ' already exists — skipped');
    END IF;
  END LOOP;
  COMMIT;
END;
/

-- ---------------------------------------------------------------------------
-- 2. Grant a user a SICWO role for a sphere.  >>> EDIT THE 4 CONSTANTS <<<
--    Match the user by email OR Auth0 subject (leave the other NULL). Re-run
--    with different values (or c_role => 'SICWO_USER') to grant more people.
--    Idempotent: won't duplicate an existing assignment.
-- ---------------------------------------------------------------------------
DECLARE
  c_account CONSTANT NUMBER        := 1;                      -- sphere (CEPHISSO_PLATFORM_ACCOUNTS_ID)
  c_email   CONSTANT VARCHAR2(255) := 'b@sphereholdings.co';  -- user email, OR NULL to match by Auth0 sub
  c_auth0   CONSTANT VARCHAR2(255) := NULL;                   -- Auth0 subject (sub), OR NULL to match by email
  c_role    CONSTANT VARCHAR2(64)  := 'SICWO_ADMIN';          -- 'SICWO_ADMIN' or 'SICWO_USER'
  v_user_id NUMBER;
  v_role_id NUMBER;
  v_cnt     NUMBER;
BEGIN
  SELECT id INTO v_user_id
    FROM CEPHISSO_PERMISSIONS.CEPHISSO_PLATFORM_USERS
   WHERE CEPHISSO_PLATFORM_ACCOUNTS_ID = c_account
     AND ( (c_email IS NOT NULL AND UPPER(email) = UPPER(c_email))
        OR (c_auth0 IS NOT NULL AND auth0_user_id = c_auth0) )
   FETCH FIRST 1 ROW ONLY;

  SELECT id INTO v_role_id
    FROM CEPHISSO_PERMISSIONS.CEPHISSO_ROLES
   WHERE machine_name = c_role;

  SELECT COUNT(*) INTO v_cnt
    FROM CEPHISSO_PERMISSIONS.CEPHISSO_ROLE_ASSIGNMENT
   WHERE CEPHISSO_PLATFORM_USERS_ID = v_user_id
     AND CEPHISSO_PLATFORM_ACCOUNTS_ID = c_account
     AND CEPHISSO_ROLES_ID = v_role_id;

  IF v_cnt = 0 THEN
    INSERT INTO CEPHISSO_PERMISSIONS.CEPHISSO_ROLE_ASSIGNMENT
      (CEPHISSO_ROLES_ID, CEPHISSO_PLATFORM_ACCOUNTS_ID, CEPHISSO_PLATFORM_USERS_ID)
      VALUES (v_role_id, c_account, v_user_id);
    COMMIT;
    DBMS_OUTPUT.PUT_LINE('Granted ' || c_role || ' to user ' || v_user_id || ' in sphere ' || c_account);
  ELSE
    DBMS_OUTPUT.PUT_LINE(c_role || ' already granted to user ' || v_user_id || ' in sphere ' || c_account);
  END IF;
EXCEPTION
  WHEN NO_DATA_FOUND THEN
    RAISE_APPLICATION_ERROR(-20010,
      'Could not resolve the user or role. Check c_account / c_email / c_auth0 point at a real '
      || 'CEPHISSO_PLATFORM_USERS row, and that section 1 created the SICWO roles.');
END;
/
