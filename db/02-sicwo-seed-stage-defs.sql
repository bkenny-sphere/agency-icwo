--------------------------------------------------------------------------------
-- SICWO · 02 · Seed the 12-stage master template (SICWO_STAGE_DEFS)
--
-- Global rows (CEPHISSO_PLATFORM_ACCOUNTS_ID = 0). Mirrors src/lib/stages.ts.
-- Safe to re-run: existing STAGE_NO rows are refreshed via MERGE.
--------------------------------------------------------------------------------

SET DEFINE OFF;

MERGE INTO CEPHISSO_SYSTEM.SICWO_STAGE_DEFS d
USING (
  SELECT 1 AS stage_no,
         'Campaign Intake From Signed Scope' AS name,
         'Convert signed scope into a clean execution-ready campaign summary.' AS objective,
         'pm' AS owner_role, 'leadership' AS gate_role, 2 AS unlocks,
         JSON('["Signed agreement / SOW","Approved budget","Campaign objective","Platforms and deliverables","Creator count and criteria","Usage and exclusivity terms","Timeline","Approval contacts","Reporting requirements","Payment terms","Compliance/legal restrictions"]') AS required_inputs,
         JSON('["Summary approved by Ops","Missing critical items resolved or logged","Kickoff materials ready"]') AS completion_criteria,
         JSON('["Missing or contradictory scope terms","Usage or exclusivity unclear","Deposit/payment terms unclear","Timeline appears unworkable","Budget or margin risk"]') AS escalation_triggers
  FROM dual UNION ALL
  SELECT 2,'Internal Campaign Kickoff','Turn approved scope into an execution plan with owners, dates, tools, and approval paths.','pm','leadership',3,
         JSON('["Campaign summary","Approved budget","Creator criteria","Deliverables","Timeline","Usage rights","Approval flow","Reporting requirements","Payment terms"]'),
         JSON('["Owners assigned","Tracker active","Timeline approved","Blockers logged","Campaign ready for sourcing or client kickoff"]'),
         JSON('["Go-live date cannot be met","Owner not assigned","Client approval process unclear","Required brief/materials missing","Legal or finance issue blocks execution"]') FROM dual UNION ALL
  SELECT 3,'Creator Sourcing and Vetting','Build a qualified creator list that fits campaign goals, client requirements, budget, and brand safety needs.','pm','client',4,
         JSON('["Target creator profile","Platform requirements","Audience requirements","Budget per creator","Deliverables","Usage rights","Brand safety restrictions","Geography/device rules","Category conflicts","Timeline"]'),
         JSON('["Shortlist approved by PM and required human/client gate","Known risks logged"]'),
         JSON('["High-value or sensitive creator choice","Brand safety flag unresolved","Client approval required but pending"]') FROM dual UNION ALL
  SELECT 4,'Creator Outreach','Contact approved creators or agents, confirm interest, collect rates, confirm availability, and gather open questions.','pm','pm',5,
         JSON('["Approved creator list","Outreach template","Campaign overview","Deliverables","Timeline","Usage rights","Brief summary","Rate guidance","Contracting/disclosure requirements"]'),
         JSON('["Creator response status captured","Open questions logged","Viable interested creators ready for negotiation"]'),
         JSON('["Non-standard ask","Relationship-sensitive response","Rate outside guidance","Usage or timeline concern","Creator requests terms before approval"]') FROM dual UNION ALL
  SELECT 5,'Negotiation and Creator Lock','Finalize creator participation terms before contracting.','pm','leadership',6,
         JSON('["Creator rate","Deliverables","Usage rights","Paid media/whitelisting needs","Exclusivity terms","Timeline","Revision rounds","Approval process","Budget remaining"]'),
         JSON('["Final terms approved by required human gate and logged in tracker"]'),
         JSON('["Budget or margin breach","Paid usage/whitelisting not in scope","Exclusivity issue","Creator asks for legal redlines","Material concession needed"]') FROM dual UNION ALL
  SELECT 6,'Contracting','Execute creator agreements that match approved terms.','legal','legal',7,
         JSON('["Creator platform name/alias","Legal name or entity","Creator or agent contact","Entity type and address","Fee","Deliverables","Usage term","Exclusivity","Timeline","Payment terms","Union status","Non-standard terms"]'),
         JSON('["Signed agreement received","Required legal fields complete","Creator cleared in tracker"]'),
         JSON('["Redline touches usage, exclusivity, indemnity, payment, union status, or deliverables","Contract missing key info","Creator wants to start without signature"]') FROM dual UNION ALL
  SELECT 7,'Creative Briefing','Turn strategy and client requirements into creator-ready instructions.','pm','client',8,
         JSON('["Approved creative brief or client materials","Objective","Required talking points","Do''s and don''ts","Platform rules","Posting instructions","Disclosure language","CTA/link/audio requirements","Submission deadline","Go-live window"]'),
         JSON('["Brief approved and sent","Submission tracker active","Creator deadlines confirmed"]'),
         JSON('["Required claim needs legal/client approval","Brief conflicts with signed scope","Posting rules unclear","Creator asks question that changes scope"]') FROM dual UNION ALL
  SELECT 8,'Content Submission and Review','Review creator content against the brief, route approvals, and manage revisions before go-live.','pm','client',9,
         JSON('["Creator submission","Brief","Review checklist","Client approval process","Revision rules","Posting deadline"]'),
         JSON('["Content approved by required human/client gates","Go-live clearance logged"]'),
         JSON('["Content posted before approval","Disclosure missing","Unlicensed audio","Prohibited claim or visual","Client feedback creates scope creep","Creator disputes revision"]') FROM dual UNION ALL
  SELECT 9,'Go-Live Coordination','Coordinate publishing, collect links, verify live content, and handle launch issues.','pm','pm',10,
         JSON('["Approved content","Posting instructions","Go-live window","Final caption/hashtag/link requirements","Disclosure requirements","Live link process"]'),
         JSON('["All posts live or exceptions logged","Links verified","Client update sent","Tracker complete"]'),
         JSON('["Late post","Wrong asset/caption/link","Disclosure missing","Client needs immediate notification","Make-good or payment hold may be needed"]') FROM dual UNION ALL
  SELECT 10,'Analytics Collection','Collect and normalize post performance data for reporting and payment closeout.','pm','pm',11,
         JSON('["Live links","Required metrics","Reporting deadlines","Platform access if available","Creator screenshot requirements","Client reporting format"]'),
         JSON('["Required analytics verified and stored","Missing-data exceptions logged","Report tables ready"]'),
         JSON('["Metrics missing past deadline","Screenshot unclear","Numbers appear inconsistent","Creator non-responsive","Analytics tied to payment but incomplete"]') FROM dual UNION ALL
  SELECT 11,'Client Reporting and Closeout','Deliver final results, document learnings, and prepare follow-up opportunities.','pm','leadership',12,
         JSON('["Final analytics","Objective","Creator list","Live links","Content examples","Timeline notes","Issues/learnings","Client reporting format","Budget actuals if needed"]'),
         JSON('["Client report approved and sent","Internal closeout notes stored","Renewal/case-study items logged"]'),
         JSON('["Results miss goals","Sensitive issue needs careful framing","Client relationship risk","Case study request","Renewal opportunity requires sales/leadership"]') FROM dual UNION ALL
  SELECT 12,'Creator Payment and Finance Closeout','Confirm fulfillment, process creator payments, reconcile actuals, and close the campaign financially.','finance','finance',NULL,
         JSON('["Signed contract","Invoice","Tax/payment forms","Live links","Analytics if required","Approved fee","Payment terms","Deductions or adjustments"]'),
         JSON('["Payments approved or scheduled","Actuals reconciled","Exceptions logged","Campaign financially closed"]'),
         JSON('["Invoice does not match terms","Payment docs missing","Creator requests early payment","Dispute raised","Client payment dependency unresolved","Sensitive banking issue"]') FROM dual
) s
ON (d.STAGE_NO = s.stage_no AND d.CEPHISSO_PLATFORM_ACCOUNTS_ID = 0)
WHEN MATCHED THEN UPDATE SET
  d.NAME = s.name, d.OBJECTIVE = s.objective, d.OWNER_ROLE = s.owner_role,
  d.GATE_ROLE = s.gate_role, d.REQUIRED_INPUTS = s.required_inputs,
  d.COMPLETION_CRITERIA = s.completion_criteria, d.ESCALATION_TRIGGERS = s.escalation_triggers,
  d.UNLOCKS_STAGE_NO = s.unlocks, d.LAST_UPDATED_ON = SYSTIMESTAMP
WHEN NOT MATCHED THEN INSERT
  (STAGE_NO, NAME, OBJECTIVE, OWNER_ROLE, GATE_ROLE, REQUIRED_INPUTS,
   COMPLETION_CRITERIA, ESCALATION_TRIGGERS, UNLOCKS_STAGE_NO, CEPHISSO_PLATFORM_ACCOUNTS_ID)
  VALUES
  (s.stage_no, s.name, s.objective, s.owner_role, s.gate_role, s.required_inputs,
   s.completion_criteria, s.escalation_triggers, s.unlocks, 0);

COMMIT;
