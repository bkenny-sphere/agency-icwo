--------------------------------------------------------------------------------
-- SICWO — Sulphur Integrated Campaign Workflow Ops
-- 01 · Golden agency tables (DDL)
--
-- Run as the schema owner (CEPHISSO_SYSTEM) or an admin able to create objects
-- in that schema. Conventions mirror the cephisso platform:
--   * Surrogate NUMBER identity primary key (ID).
--   * UUID business key (VARCHAR2(64)) — what the SPA uses as the external id.
--   * CEPHISSO_PLATFORM_ACCOUNTS_ID NUMBER tenant FK (0 = global template rows).
--   * Standard CREATED_ON / CREATED_BY / LAST_UPDATED_ON / LAST_UPDATED_BY audit.
--   * Native JSON columns for flexible / relational-lite data.
--   * ROW ARCHIVAL for soft-delete + as-of history.
--
-- Idempotent-ish: wrapped table creates ignore ORA-00955 (name already used).
--------------------------------------------------------------------------------

SET DEFINE OFF;

--------------------------------------------------------------------------------
-- Helper: create table swallowing "already exists" so re-runs are safe.
--------------------------------------------------------------------------------
DECLARE
  PROCEDURE ddl(p_sql IN CLOB) IS
  BEGIN
    EXECUTE IMMEDIATE p_sql;
  EXCEPTION
    WHEN OTHERS THEN
      IF SQLCODE IN (-955, -1430, -1442, -2260, -2261) THEN NULL; -- exists / dup
      ELSE RAISE;
      END IF;
  END;
BEGIN
  ----------------------------------------------------------------------------
  -- SICWO_ROLE_ASSIGNMENTS — workflow role tiers (leadership/pm/legal/finance)
  ----------------------------------------------------------------------------
  ddl(q'[
    CREATE TABLE CEPHISSO_SYSTEM.SICWO_ROLE_ASSIGNMENTS (
      ID                            NUMBER GENERATED ALWAYS AS IDENTITY,
      UUID                          VARCHAR2(64 CHAR) DEFAULT SYS_GUID(),
      USER_ID                       VARCHAR2(128 CHAR) NOT NULL,
      ROLE                          VARCHAR2(40 CHAR)  NOT NULL,
      CREATED_ON                    TIMESTAMP DEFAULT SYSTIMESTAMP,
      CREATED_BY                    VARCHAR2(255 CHAR) DEFAULT USER,
      LAST_UPDATED_ON               TIMESTAMP,
      LAST_UPDATED_BY               VARCHAR2(255 CHAR),
      CEPHISSO_PLATFORM_ACCOUNTS_ID NUMBER NOT NULL,
      CONSTRAINT PK_SICWO_ROLE_ASSN PRIMARY KEY (ID),
      CONSTRAINT UQ_SICWO_ROLE_ASSN_UUID UNIQUE (UUID)
    ) ROW ARCHIVAL
  ]');

  ----------------------------------------------------------------------------
  -- SICWO_CAMPAIGNS
  ----------------------------------------------------------------------------
  ddl(q'[
    CREATE TABLE CEPHISSO_SYSTEM.SICWO_CAMPAIGNS (
      ID                            NUMBER GENERATED ALWAYS AS IDENTITY,
      UUID                          VARCHAR2(64 CHAR) DEFAULT SYS_GUID(),
      CLIENT                        VARCHAR2(255 CHAR),
      OBJECTIVE                     CLOB,
      PLATFORMS                     JSON,
      BUDGET                        NUMBER,
      TIMELINE                      JSON,
      USAGE_TERMS                   CLOB,
      APPROVAL_CONTACTS             JSON,
      REPORTING_FORMAT              VARCHAR2(255 CHAR),
      COMPLIANCE_RULES              CLOB,
      CREATOR_COUNT                 NUMBER,
      CREATOR_CRITERIA              CLOB,
      STATUS                        VARCHAR2(40 CHAR) DEFAULT 'intake',
      PAYMENT_STATUS                VARCHAR2(40 CHAR) DEFAULT 'not_started',
      CURRENT_STAGE_NO              NUMBER DEFAULT 1,
      METADATA                      JSON,
      CREATED_ON                    TIMESTAMP DEFAULT SYSTIMESTAMP,
      CREATED_BY                    VARCHAR2(255 CHAR) DEFAULT USER,
      LAST_UPDATED_ON               TIMESTAMP,
      LAST_UPDATED_BY               VARCHAR2(255 CHAR),
      CEPHISSO_PLATFORM_ACCOUNTS_ID NUMBER NOT NULL,
      CONSTRAINT PK_SICWO_CAMPAIGNS PRIMARY KEY (ID),
      CONSTRAINT UQ_SICWO_CAMPAIGNS_UUID UNIQUE (UUID)
    ) ROW ARCHIVAL
  ]');

  ----------------------------------------------------------------------------
  -- SICWO_STAGE_DEFS — the 12-stage template (global, tenant = 0)
  ----------------------------------------------------------------------------
  ddl(q'[
    CREATE TABLE CEPHISSO_SYSTEM.SICWO_STAGE_DEFS (
      ID                            NUMBER GENERATED ALWAYS AS IDENTITY,
      UUID                          VARCHAR2(64 CHAR) DEFAULT SYS_GUID(),
      STAGE_NO                      NUMBER NOT NULL,
      NAME                          VARCHAR2(255 CHAR),
      OBJECTIVE                     CLOB,
      OWNER_ROLE                    VARCHAR2(40 CHAR),
      GATE_ROLE                     VARCHAR2(40 CHAR),
      REQUIRED_INPUTS               JSON,
      COMPLETION_CRITERIA           JSON,
      ESCALATION_TRIGGERS           JSON,
      UNLOCKS_STAGE_NO              NUMBER,
      CREATED_ON                    TIMESTAMP DEFAULT SYSTIMESTAMP,
      CREATED_BY                    VARCHAR2(255 CHAR) DEFAULT USER,
      LAST_UPDATED_ON               TIMESTAMP,
      LAST_UPDATED_BY               VARCHAR2(255 CHAR),
      CEPHISSO_PLATFORM_ACCOUNTS_ID NUMBER DEFAULT 0 NOT NULL,
      CONSTRAINT PK_SICWO_STAGE_DEFS PRIMARY KEY (ID),
      CONSTRAINT UQ_SICWO_STAGE_DEFS_UUID UNIQUE (UUID)
    ) ROW ARCHIVAL
  ]');

  ----------------------------------------------------------------------------
  -- SICWO_CAMPAIGN_STAGES — per-campaign stage instances
  ----------------------------------------------------------------------------
  ddl(q'[
    CREATE TABLE CEPHISSO_SYSTEM.SICWO_CAMPAIGN_STAGES (
      ID                            NUMBER GENERATED ALWAYS AS IDENTITY,
      UUID                          VARCHAR2(64 CHAR) DEFAULT SYS_GUID(),
      CAMPAIGN_ID                   VARCHAR2(64 CHAR) NOT NULL,
      STAGE_NO                      NUMBER NOT NULL,
      STATUS                        VARCHAR2(40 CHAR) DEFAULT 'not_started',
      DUE_DATE                      DATE,
      OWNER_USER_ID                 VARCHAR2(128 CHAR),
      MISSING_INFO                  JSON,
      NEXT_ACTION                   VARCHAR2(1000 CHAR),
      STAGE_DATA                    JSON,
      STARTED_ON                    TIMESTAMP,
      COMPLETED_ON                  TIMESTAMP,
      CREATED_ON                    TIMESTAMP DEFAULT SYSTIMESTAMP,
      CREATED_BY                    VARCHAR2(255 CHAR) DEFAULT USER,
      LAST_UPDATED_ON               TIMESTAMP,
      LAST_UPDATED_BY               VARCHAR2(255 CHAR),
      CEPHISSO_PLATFORM_ACCOUNTS_ID NUMBER NOT NULL,
      CONSTRAINT PK_SICWO_CAMPAIGN_STAGES PRIMARY KEY (ID),
      CONSTRAINT UQ_SICWO_CMP_STAGES_UUID UNIQUE (UUID)
    ) ROW ARCHIVAL
  ]');

  ----------------------------------------------------------------------------
  -- SICWO_CREATORS — master creator roster
  ----------------------------------------------------------------------------
  ddl(q'[
    CREATE TABLE CEPHISSO_SYSTEM.SICWO_CREATORS (
      ID                            NUMBER GENERATED ALWAYS AS IDENTITY,
      UUID                          VARCHAR2(64 CHAR) DEFAULT SYS_GUID(),
      HANDLE                        VARCHAR2(255 CHAR),
      PLATFORMS                     JSON,
      AGENCY_CONTACT                VARCHAR2(255 CHAR),
      LEGAL_PAYEE_REF               VARCHAR2(255 CHAR),
      UNION_STATUS                  VARCHAR2(80 CHAR),
      CATEGORY                      VARCHAR2(120 CHAR),
      AUDIENCE_METRICS              JSON,
      ELIGIBILITY_FLAGS             JSON,
      PRIOR_HISTORY                 CLOB,
      CREATED_ON                    TIMESTAMP DEFAULT SYSTIMESTAMP,
      CREATED_BY                    VARCHAR2(255 CHAR) DEFAULT USER,
      LAST_UPDATED_ON               TIMESTAMP,
      LAST_UPDATED_BY               VARCHAR2(255 CHAR),
      CEPHISSO_PLATFORM_ACCOUNTS_ID NUMBER NOT NULL,
      CONSTRAINT PK_SICWO_CREATORS PRIMARY KEY (ID),
      CONSTRAINT UQ_SICWO_CREATORS_UUID UNIQUE (UUID)
    ) ROW ARCHIVAL
  ]');

  ----------------------------------------------------------------------------
  -- SICWO_CAMPAIGN_CREATORS — creator participation per campaign
  ----------------------------------------------------------------------------
  ddl(q'[
    CREATE TABLE CEPHISSO_SYSTEM.SICWO_CAMPAIGN_CREATORS (
      ID                            NUMBER GENERATED ALWAYS AS IDENTITY,
      UUID                          VARCHAR2(64 CHAR) DEFAULT SYS_GUID(),
      CAMPAIGN_ID                   VARCHAR2(64 CHAR) NOT NULL,
      CREATOR_ID                    VARCHAR2(64 CHAR) NOT NULL,
      STATUS                        VARCHAR2(40 CHAR) DEFAULT 'prospect',
      RATE                          NUMBER,
      FIT_SCORE                     NUMBER,
      RISK_FLAGS                    JSON,
      OUTREACH_STATUS               VARCHAR2(40 CHAR),
      CONTRACT_STATUS               VARCHAR2(40 CHAR),
      CONTENT_STATUS                VARCHAR2(40 CHAR),
      ANALYTICS_STATUS              VARCHAR2(40 CHAR),
      PAYMENT_STATUS                VARCHAR2(40 CHAR) DEFAULT 'not_started',
      CREATED_ON                    TIMESTAMP DEFAULT SYSTIMESTAMP,
      CREATED_BY                    VARCHAR2(255 CHAR) DEFAULT USER,
      LAST_UPDATED_ON               TIMESTAMP,
      LAST_UPDATED_BY               VARCHAR2(255 CHAR),
      CEPHISSO_PLATFORM_ACCOUNTS_ID NUMBER NOT NULL,
      CONSTRAINT PK_SICWO_CMP_CREATORS PRIMARY KEY (ID),
      CONSTRAINT UQ_SICWO_CMP_CREATORS_UUID UNIQUE (UUID)
    ) ROW ARCHIVAL
  ]');

  ----------------------------------------------------------------------------
  -- SICWO_OUTREACH
  ----------------------------------------------------------------------------
  ddl(q'[
    CREATE TABLE CEPHISSO_SYSTEM.SICWO_OUTREACH (
      ID                            NUMBER GENERATED ALWAYS AS IDENTITY,
      UUID                          VARCHAR2(64 CHAR) DEFAULT SYS_GUID(),
      CAMPAIGN_ID                   VARCHAR2(64 CHAR) NOT NULL,
      CAMPAIGN_CREATOR_ID           VARCHAR2(64 CHAR),
      STATUS                        VARCHAR2(40 CHAR),
      CHANNEL                       VARCHAR2(80 CHAR),
      RATE_ASK                      NUMBER,
      AVAILABILITY                  VARCHAR2(1000 CHAR),
      LAST_CONTACT                  TIMESTAMP,
      NEXT_ACTION                   VARCHAR2(1000 CHAR),
      OPEN_QUESTIONS                JSON,
      CREATED_ON                    TIMESTAMP DEFAULT SYSTIMESTAMP,
      CREATED_BY                    VARCHAR2(255 CHAR) DEFAULT USER,
      LAST_UPDATED_ON               TIMESTAMP,
      LAST_UPDATED_BY               VARCHAR2(255 CHAR),
      CEPHISSO_PLATFORM_ACCOUNTS_ID NUMBER NOT NULL,
      CONSTRAINT PK_SICWO_OUTREACH PRIMARY KEY (ID),
      CONSTRAINT UQ_SICWO_OUTREACH_UUID UNIQUE (UUID)
    ) ROW ARCHIVAL
  ]');

  ----------------------------------------------------------------------------
  -- SICWO_OFFERS — locked terms
  ----------------------------------------------------------------------------
  ddl(q'[
    CREATE TABLE CEPHISSO_SYSTEM.SICWO_OFFERS (
      ID                            NUMBER GENERATED ALWAYS AS IDENTITY,
      UUID                          VARCHAR2(64 CHAR) DEFAULT SYS_GUID(),
      CAMPAIGN_ID                   VARCHAR2(64 CHAR) NOT NULL,
      CAMPAIGN_CREATOR_ID           VARCHAR2(64 CHAR),
      FEE                           NUMBER,
      DELIVERABLES                  JSON,
      USAGE_WINDOW                  VARCHAR2(255 CHAR),
      EXCLUSIVITY                   VARCHAR2(1000 CHAR),
      WHITELISTING                  VARCHAR2(1000 CHAR),
      BOOSTING_RIGHTS               VARCHAR2(1000 CHAR),
      REVISION_ROUNDS               NUMBER,
      TIMELINE                      JSON,
      PAYMENT_TERMS                 VARCHAR2(1000 CHAR),
      STATUS                        VARCHAR2(40 CHAR) DEFAULT 'draft',
      CREATED_ON                    TIMESTAMP DEFAULT SYSTIMESTAMP,
      CREATED_BY                    VARCHAR2(255 CHAR) DEFAULT USER,
      LAST_UPDATED_ON               TIMESTAMP,
      LAST_UPDATED_BY               VARCHAR2(255 CHAR),
      CEPHISSO_PLATFORM_ACCOUNTS_ID NUMBER NOT NULL,
      CONSTRAINT PK_SICWO_OFFERS PRIMARY KEY (ID),
      CONSTRAINT UQ_SICWO_OFFERS_UUID UNIQUE (UUID)
    ) ROW ARCHIVAL
  ]');

  ----------------------------------------------------------------------------
  -- SICWO_CONTRACTS
  ----------------------------------------------------------------------------
  ddl(q'[
    CREATE TABLE CEPHISSO_SYSTEM.SICWO_CONTRACTS (
      ID                            NUMBER GENERATED ALWAYS AS IDENTITY,
      UUID                          VARCHAR2(64 CHAR) DEFAULT SYS_GUID(),
      CAMPAIGN_ID                   VARCHAR2(64 CHAR) NOT NULL,
      CAMPAIGN_CREATOR_ID           VARCHAR2(64 CHAR),
      COUNTERPARTY_ENTITY           VARCHAR2(255 CHAR),
      STATUS                        VARCHAR2(40 CHAR) DEFAULT 'draft',
      ESIGN_ID                      VARCHAR2(128 CHAR),
      SIGNED_DATE                   DATE,
      NON_STANDARD_TERMS            CLOB,
      REDLINE_SUMMARY               CLOB,
      CREATED_ON                    TIMESTAMP DEFAULT SYSTIMESTAMP,
      CREATED_BY                    VARCHAR2(255 CHAR) DEFAULT USER,
      LAST_UPDATED_ON               TIMESTAMP,
      LAST_UPDATED_BY               VARCHAR2(255 CHAR),
      CEPHISSO_PLATFORM_ACCOUNTS_ID NUMBER NOT NULL,
      CONSTRAINT PK_SICWO_CONTRACTS PRIMARY KEY (ID),
      CONSTRAINT UQ_SICWO_CONTRACTS_UUID UNIQUE (UUID)
    ) ROW ARCHIVAL
  ]');

  ----------------------------------------------------------------------------
  -- SICWO_CONTENT_ASSETS
  ----------------------------------------------------------------------------
  ddl(q'[
    CREATE TABLE CEPHISSO_SYSTEM.SICWO_CONTENT_ASSETS (
      ID                            NUMBER GENERATED ALWAYS AS IDENTITY,
      UUID                          VARCHAR2(64 CHAR) DEFAULT SYS_GUID(),
      CAMPAIGN_ID                   VARCHAR2(64 CHAR) NOT NULL,
      CAMPAIGN_CREATOR_ID           VARCHAR2(64 CHAR),
      ASSET_TYPE                    VARCHAR2(80 CHAR),
      BRIEF_REFERENCE               VARCHAR2(255 CHAR),
      SUBMISSION                    CLOB,
      REVIEW_STATUS                 VARCHAR2(40 CHAR) DEFAULT 'not_started',
      REVISION_NOTES                CLOB,
      APPROVAL_STATUS               VARCHAR2(40 CHAR),
      GO_LIVE_DATE                  DATE,
      LIVE_URL                      VARCHAR2(1000 CHAR),
      DISCLOSURE_CHECK              JSON,
      CREATED_ON                    TIMESTAMP DEFAULT SYSTIMESTAMP,
      CREATED_BY                    VARCHAR2(255 CHAR) DEFAULT USER,
      LAST_UPDATED_ON               TIMESTAMP,
      LAST_UPDATED_BY               VARCHAR2(255 CHAR),
      CEPHISSO_PLATFORM_ACCOUNTS_ID NUMBER NOT NULL,
      CONSTRAINT PK_SICWO_CONTENT_ASSETS PRIMARY KEY (ID),
      CONSTRAINT UQ_SICWO_CONTENT_UUID UNIQUE (UUID)
    ) ROW ARCHIVAL
  ]');

  ----------------------------------------------------------------------------
  -- SICWO_ANALYTICS
  ----------------------------------------------------------------------------
  ddl(q'[
    CREATE TABLE CEPHISSO_SYSTEM.SICWO_ANALYTICS (
      ID                            NUMBER GENERATED ALWAYS AS IDENTITY,
      UUID                          VARCHAR2(64 CHAR) DEFAULT SYS_GUID(),
      CAMPAIGN_ID                   VARCHAR2(64 CHAR) NOT NULL,
      CONTENT_ASSET_ID              VARCHAR2(64 CHAR),
      POST_URL                      VARCHAR2(1000 CHAR),
      POST_DATE                     DATE,
      METRICS_24H                   JSON,
      METRICS_7D                    JSON,
      METRICS_30D                   JSON,
      ENGAGEMENT                    NUMBER,
      WATCH_TIME                    NUMBER,
      CLICKS                        NUMBER,
      SCREENSHOTS                   JSON,
      CREATED_ON                    TIMESTAMP DEFAULT SYSTIMESTAMP,
      CREATED_BY                    VARCHAR2(255 CHAR) DEFAULT USER,
      LAST_UPDATED_ON               TIMESTAMP,
      LAST_UPDATED_BY               VARCHAR2(255 CHAR),
      CEPHISSO_PLATFORM_ACCOUNTS_ID NUMBER NOT NULL,
      CONSTRAINT PK_SICWO_ANALYTICS PRIMARY KEY (ID),
      CONSTRAINT UQ_SICWO_ANALYTICS_UUID UNIQUE (UUID)
    ) ROW ARCHIVAL
  ]');

  ----------------------------------------------------------------------------
  -- SICWO_PAYMENTS
  ----------------------------------------------------------------------------
  ddl(q'[
    CREATE TABLE CEPHISSO_SYSTEM.SICWO_PAYMENTS (
      ID                            NUMBER GENERATED ALWAYS AS IDENTITY,
      UUID                          VARCHAR2(64 CHAR) DEFAULT SYS_GUID(),
      CAMPAIGN_ID                   VARCHAR2(64 CHAR) NOT NULL,
      CAMPAIGN_CREATOR_ID           VARCHAR2(64 CHAR),
      PAYEE_REF                     VARCHAR2(255 CHAR),
      INVOICE_REF                   VARCHAR2(255 CHAR),
      AMOUNT                        NUMBER,
      DEDUCTIONS                    NUMBER,
      STATUS                        VARCHAR2(40 CHAR) DEFAULT 'not_started',
      PAID_DATE                     DATE,
      BANKING_REFERENCE             VARCHAR2(255 CHAR),
      CREATED_ON                    TIMESTAMP DEFAULT SYSTIMESTAMP,
      CREATED_BY                    VARCHAR2(255 CHAR) DEFAULT USER,
      LAST_UPDATED_ON               TIMESTAMP,
      LAST_UPDATED_BY               VARCHAR2(255 CHAR),
      CEPHISSO_PLATFORM_ACCOUNTS_ID NUMBER NOT NULL,
      CONSTRAINT PK_SICWO_PAYMENTS PRIMARY KEY (ID),
      CONSTRAINT UQ_SICWO_PAYMENTS_UUID UNIQUE (UUID)
    ) ROW ARCHIVAL
  ]');

  ----------------------------------------------------------------------------
  -- SICWO_TASKS
  ----------------------------------------------------------------------------
  ddl(q'[
    CREATE TABLE CEPHISSO_SYSTEM.SICWO_TASKS (
      ID                            NUMBER GENERATED ALWAYS AS IDENTITY,
      UUID                          VARCHAR2(64 CHAR) DEFAULT SYS_GUID(),
      CAMPAIGN_ID                   VARCHAR2(64 CHAR) NOT NULL,
      STAGE_NO                      NUMBER,
      TITLE                         VARCHAR2(1000 CHAR),
      OWNER_USER_ID                 VARCHAR2(128 CHAR),
      DUE_DATE                      DATE,
      STATUS                        VARCHAR2(40 CHAR) DEFAULT 'open',
      BLOCKER                       VARCHAR2(1000 CHAR),
      NEXT_ACTION                   VARCHAR2(1000 CHAR),
      APPROVAL_REQUIRED             NUMBER DEFAULT 0,
      CREATED_ON                    TIMESTAMP DEFAULT SYSTIMESTAMP,
      CREATED_BY                    VARCHAR2(255 CHAR) DEFAULT USER,
      LAST_UPDATED_ON               TIMESTAMP,
      LAST_UPDATED_BY               VARCHAR2(255 CHAR),
      CEPHISSO_PLATFORM_ACCOUNTS_ID NUMBER NOT NULL,
      CONSTRAINT PK_SICWO_TASKS PRIMARY KEY (ID),
      CONSTRAINT UQ_SICWO_TASKS_UUID UNIQUE (UUID)
    ) ROW ARCHIVAL
  ]');

  ----------------------------------------------------------------------------
  -- SICWO_APPROVALS — the human approval queue
  ----------------------------------------------------------------------------
  ddl(q'[
    CREATE TABLE CEPHISSO_SYSTEM.SICWO_APPROVALS (
      ID                            NUMBER GENERATED ALWAYS AS IDENTITY,
      UUID                          VARCHAR2(64 CHAR) DEFAULT SYS_GUID(),
      CAMPAIGN_ID                   VARCHAR2(64 CHAR) NOT NULL,
      STAGE_ID                      VARCHAR2(64 CHAR),
      STAGE_NO                      NUMBER,
      CREATOR_ID                    VARCHAR2(64 CHAR),
      ITEM_TYPE                     VARCHAR2(80 CHAR),
      TITLE                         VARCHAR2(500 CHAR),
      DRAFT_OUTPUT                  CLOB,
      SOURCE_DATA                   JSON,
      AI_RECOMMENDATION             CLOB,
      RISK_FLAGS                    JSON,
      MISSING_INFO                  JSON,
      REQUIRED_ROLE                 VARCHAR2(40 CHAR),
      DECISION                      VARCHAR2(40 CHAR) DEFAULT 'pending',
      CLIENT_CONTACT                VARCHAR2(255 CHAR),
      DECIDED_BY                    VARCHAR2(128 CHAR),
      DECIDED_AT                    TIMESTAMP,
      NOTES                         CLOB,
      FILE_REF                      VARCHAR2(128 CHAR),
      CREATED_ON                    TIMESTAMP DEFAULT SYSTIMESTAMP,
      CREATED_BY                    VARCHAR2(255 CHAR) DEFAULT USER,
      LAST_UPDATED_ON               TIMESTAMP,
      LAST_UPDATED_BY               VARCHAR2(255 CHAR),
      CEPHISSO_PLATFORM_ACCOUNTS_ID NUMBER NOT NULL,
      CONSTRAINT PK_SICWO_APPROVALS PRIMARY KEY (ID),
      CONSTRAINT UQ_SICWO_APPROVALS_UUID UNIQUE (UUID)
    ) ROW ARCHIVAL
  ]');

  ----------------------------------------------------------------------------
  -- SICWO_AI_ANALYSES — RAG/audit + drafting results (human-gated)
  ----------------------------------------------------------------------------
  ddl(q'[
    CREATE TABLE CEPHISSO_SYSTEM.SICWO_AI_ANALYSES (
      ID                            NUMBER GENERATED ALWAYS AS IDENTITY,
      UUID                          VARCHAR2(64 CHAR) DEFAULT SYS_GUID(),
      CAMPAIGN_ID                   VARCHAR2(64 CHAR) NOT NULL,
      STAGE_NO                      NUMBER,
      ANALYSIS_TYPE                 VARCHAR2(60 CHAR),
      INPUT_CRITERIA                CLOB,
      SOURCE_REFS                   JSON,
      RESULT                        CLOB,
      RESULT_DATA                   JSON,
      RISK_SCORE                    NUMBER,
      FLAGS                         JSON,
      STATUS                        VARCHAR2(40 CHAR) DEFAULT 'draft',
      LLM_DEPLOYMENT_ID             NUMBER,
      AI_CONVERSATIONS_ID           NUMBER,
      CREATED_ON                    TIMESTAMP DEFAULT SYSTIMESTAMP,
      CREATED_BY                    VARCHAR2(255 CHAR) DEFAULT USER,
      LAST_UPDATED_ON               TIMESTAMP,
      LAST_UPDATED_BY               VARCHAR2(255 CHAR),
      CEPHISSO_PLATFORM_ACCOUNTS_ID NUMBER NOT NULL,
      CONSTRAINT PK_SICWO_AI_ANALYSES PRIMARY KEY (ID),
      CONSTRAINT UQ_SICWO_AI_ANALYSES_UUID UNIQUE (UUID)
    ) ROW ARCHIVAL
  ]');

  ----------------------------------------------------------------------------
  -- SICWO_AUDIT_LOG — full reconstructable trail
  ----------------------------------------------------------------------------
  ddl(q'[
    CREATE TABLE CEPHISSO_SYSTEM.SICWO_AUDIT_LOG (
      ID                            NUMBER GENERATED ALWAYS AS IDENTITY,
      UUID                          VARCHAR2(64 CHAR) DEFAULT SYS_GUID(),
      CAMPAIGN_ID                   VARCHAR2(64 CHAR) NOT NULL,
      STAGE_NO                      NUMBER,
      ACTOR                         VARCHAR2(128 CHAR),
      ACTION_TYPE                   VARCHAR2(80 CHAR),
      ENTITY_TYPE                   VARCHAR2(80 CHAR),
      ENTITY_ID                     VARCHAR2(64 CHAR),
      SUMMARY                       VARCHAR2(2000 CHAR),
      BEFORE_DATA                   JSON,
      AFTER_DATA                    JSON,
      SOURCE_DATA                   JSON,
      CREATED_ON                    TIMESTAMP DEFAULT SYSTIMESTAMP,
      CREATED_BY                    VARCHAR2(255 CHAR) DEFAULT USER,
      LAST_UPDATED_ON               TIMESTAMP,
      LAST_UPDATED_BY               VARCHAR2(255 CHAR),
      CEPHISSO_PLATFORM_ACCOUNTS_ID NUMBER NOT NULL,
      CONSTRAINT PK_SICWO_AUDIT_LOG PRIMARY KEY (ID),
      CONSTRAINT UQ_SICWO_AUDIT_LOG_UUID UNIQUE (UUID)
    ) ROW ARCHIVAL
  ]');

  ----------------------------------------------------------------------------
  -- SICWO_RULE_CHECKS — cross-cutting rules engine output (Phase 3)
  ----------------------------------------------------------------------------
  ddl(q'[
    CREATE TABLE CEPHISSO_SYSTEM.SICWO_RULE_CHECKS (
      ID                            NUMBER GENERATED ALWAYS AS IDENTITY,
      UUID                          VARCHAR2(64 CHAR) DEFAULT SYS_GUID(),
      CAMPAIGN_ID                   VARCHAR2(64 CHAR) NOT NULL,
      RULE_CATEGORY                 VARCHAR2(80 CHAR),
      SUBJECT_TYPE                  VARCHAR2(80 CHAR),
      SUBJECT_ID                    VARCHAR2(64 CHAR),
      STATUS                        VARCHAR2(20 CHAR),
      DETAILS                       JSON,
      CHECKED_ON                    TIMESTAMP,
      CHECKED_BY                    VARCHAR2(128 CHAR),
      CREATED_ON                    TIMESTAMP DEFAULT SYSTIMESTAMP,
      CREATED_BY                    VARCHAR2(255 CHAR) DEFAULT USER,
      LAST_UPDATED_ON               TIMESTAMP,
      LAST_UPDATED_BY               VARCHAR2(255 CHAR),
      CEPHISSO_PLATFORM_ACCOUNTS_ID NUMBER NOT NULL,
      CONSTRAINT PK_SICWO_RULE_CHECKS PRIMARY KEY (ID),
      CONSTRAINT UQ_SICWO_RULE_CHECKS_UUID UNIQUE (UUID)
    ) ROW ARCHIVAL
  ]');

  ----------------------------------------------------------------------------
  -- SICWO_ENTITY_FILES — polymorphic join to reuse CEPHISSO FILES + vectors
  ----------------------------------------------------------------------------
  ddl(q'[
    CREATE TABLE CEPHISSO_SYSTEM.SICWO_ENTITY_FILES (
      ID                            NUMBER GENERATED ALWAYS AS IDENTITY,
      UUID                          VARCHAR2(64 CHAR) DEFAULT SYS_GUID(),
      CAMPAIGN_ID                   VARCHAR2(64 CHAR),
      ENTITY_TYPE                   VARCHAR2(80 CHAR) NOT NULL,
      ENTITY_ID                     VARCHAR2(64 CHAR) NOT NULL,
      FILES_ID                      VARCHAR2(64 CHAR) NOT NULL,
      FILENAME                      VARCHAR2(1000 CHAR),
      FILE_ROLE                     VARCHAR2(20 CHAR) DEFAULT 'input',
      VECTORIZED                    NUMBER DEFAULT 0,
      CREATED_ON                    TIMESTAMP DEFAULT SYSTIMESTAMP,
      CREATED_BY                    VARCHAR2(255 CHAR) DEFAULT USER,
      LAST_UPDATED_ON               TIMESTAMP,
      LAST_UPDATED_BY               VARCHAR2(255 CHAR),
      CEPHISSO_PLATFORM_ACCOUNTS_ID NUMBER NOT NULL,
      CONSTRAINT PK_SICWO_ENTITY_FILES PRIMARY KEY (ID),
      CONSTRAINT UQ_SICWO_ENTITY_FILES_UUID UNIQUE (UUID)
    ) ROW ARCHIVAL
  ]');
END;
/

--------------------------------------------------------------------------------
-- Secondary indexes for the common lookup paths the SPA uses.
--------------------------------------------------------------------------------
DECLARE
  PROCEDURE idx(p_sql IN VARCHAR2) IS
  BEGIN
    EXECUTE IMMEDIATE p_sql;
  EXCEPTION WHEN OTHERS THEN IF SQLCODE = -955 THEN NULL; ELSE RAISE; END IF;
  END;
BEGIN
  idx('CREATE INDEX CEPHISSO_SYSTEM.IX_SICWO_STAGES_CMP    ON CEPHISSO_SYSTEM.SICWO_CAMPAIGN_STAGES (CAMPAIGN_ID)');
  idx('CREATE INDEX CEPHISSO_SYSTEM.IX_SICWO_CC_CMP         ON CEPHISSO_SYSTEM.SICWO_CAMPAIGN_CREATORS (CAMPAIGN_ID)');
  idx('CREATE INDEX CEPHISSO_SYSTEM.IX_SICWO_APR_CMP        ON CEPHISSO_SYSTEM.SICWO_APPROVALS (CAMPAIGN_ID)');
  idx('CREATE INDEX CEPHISSO_SYSTEM.IX_SICWO_APR_DECISION   ON CEPHISSO_SYSTEM.SICWO_APPROVALS (DECISION)');
  idx('CREATE INDEX CEPHISSO_SYSTEM.IX_SICWO_TASKS_CMP      ON CEPHISSO_SYSTEM.SICWO_TASKS (CAMPAIGN_ID)');
  idx('CREATE INDEX CEPHISSO_SYSTEM.IX_SICWO_AUDIT_CMP      ON CEPHISSO_SYSTEM.SICWO_AUDIT_LOG (CAMPAIGN_ID)');
  idx('CREATE INDEX CEPHISSO_SYSTEM.IX_SICWO_AIA_CMP        ON CEPHISSO_SYSTEM.SICWO_AI_ANALYSES (CAMPAIGN_ID)');
  idx('CREATE INDEX CEPHISSO_SYSTEM.IX_SICWO_EF_ENTITY      ON CEPHISSO_SYSTEM.SICWO_ENTITY_FILES (ENTITY_TYPE, ENTITY_ID)');
  idx('CREATE INDEX CEPHISSO_SYSTEM.IX_SICWO_EF_CMP         ON CEPHISSO_SYSTEM.SICWO_ENTITY_FILES (CAMPAIGN_ID)');
  idx('CREATE INDEX CEPHISSO_SYSTEM.IX_SICWO_RA_USER        ON CEPHISSO_SYSTEM.SICWO_ROLE_ASSIGNMENTS (USER_ID)');
END;
/

--------------------------------------------------------------------------------
-- Keep LAST_UPDATED_ON current on every row update.
--------------------------------------------------------------------------------
DECLARE
  PROCEDURE mk_trg(p_table IN VARCHAR2) IS
    v_sql VARCHAR2(4000);
  BEGIN
    v_sql :=
      'CREATE OR REPLACE TRIGGER CEPHISSO_SYSTEM.TRG_' || p_table || '_UPD ' ||
      'BEFORE UPDATE ON CEPHISSO_SYSTEM.' || p_table || ' FOR EACH ROW ' ||
      'BEGIN :NEW.LAST_UPDATED_ON := SYSTIMESTAMP; END;';
    EXECUTE IMMEDIATE v_sql;
  END;
BEGIN
  FOR t IN (
    SELECT column_value AS tname FROM TABLE(sys.odcivarchar2list(
      'SICWO_ROLE_ASSIGNMENTS','SICWO_CAMPAIGNS','SICWO_STAGE_DEFS','SICWO_CAMPAIGN_STAGES',
      'SICWO_CREATORS','SICWO_CAMPAIGN_CREATORS','SICWO_OUTREACH','SICWO_OFFERS','SICWO_CONTRACTS',
      'SICWO_CONTENT_ASSETS','SICWO_ANALYTICS','SICWO_PAYMENTS','SICWO_TASKS','SICWO_APPROVALS',
      'SICWO_AI_ANALYSES','SICWO_AUDIT_LOG','SICWO_RULE_CHECKS','SICWO_ENTITY_FILES'))
  ) LOOP
    mk_trg(t.tname);
  END LOOP;
END;
/
