/* ------------------------------------------------------------------ */
/*  SICWO — Sulphur Integrated Campaign Workflow Ops : Domain Types    */
/* ------------------------------------------------------------------ */

// ---- Roles --------------------------------------------------------
//
// Two layers (see plan section 3):
//  - Base access role: `admin` | `user` (from the CEPHISSO sphere roster).
//  - Workflow roles layered on top from SICWO role assignments and mapped to
//    the brief's access tiers: leadership, pm, legal, finance.
// `client` is NOT an authenticated role in v1 — client approvals are recorded
// by staff on the client's behalf (staff-proxy).
export type UserRole = 'admin' | 'user' | 'leadership' | 'pm' | 'legal' | 'finance';

/** Roles that gate stages / approvals (everything except the base access roles). */
export const WORKFLOW_ROLES = ['leadership', 'pm', 'legal', 'finance'] as const;
export type WorkflowRole = (typeof WORKFLOW_ROLES)[number];

/** Approver role required on an item — includes the pseudo `client` gate. */
export type ApproverRole = WorkflowRole | 'client';

export interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  roles: UserRole[];
  department: string;
  avatarUrl: string | null;
  active: boolean;
  createdAt: string;
}

// ---- Stage / status model (brief section 2) -----------------------

export type StageStatus =
  | 'not_started'
  | 'in_progress'
  | 'blocked'
  | 'ready_for_review'
  | 'approved'
  | 'complete';

export const STAGE_STATUS_LABELS: Record<StageStatus, string> = {
  not_started: 'Not started',
  in_progress: 'In progress',
  blocked: 'Blocked',
  ready_for_review: 'Ready for review',
  approved: 'Approved',
  complete: 'Complete',
};

export type CampaignStatus =
  | 'intake'
  | 'kickoff'
  | 'sourcing'
  | 'outreach'
  | 'negotiation'
  | 'contracting'
  | 'briefing'
  | 'content_review'
  | 'go_live'
  | 'analytics'
  | 'reporting'
  | 'payment'
  | 'archived';

export type PaymentStatus = 'not_started' | 'pending' | 'scheduled' | 'paid' | 'disputed';

// ---- Canonical data model (brief section 5) -----------------------

export interface Campaign {
  id: string;
  client: string;
  objective: string;
  platforms: string[];
  budget: number | null;
  timeline: CampaignTimeline;
  usageTerms: string;
  approvalContacts: ApprovalContact[];
  reportingFormat: string;
  complianceRules: string;
  creatorCount: number | null;
  creatorCriteria: string;
  status: CampaignStatus;
  paymentStatus: PaymentStatus;
  currentStageNo: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignTimeline {
  startDate?: string | null;
  goLiveDate?: string | null;
  endDate?: string | null;
  notes?: string;
}

export interface ApprovalContact {
  name: string;
  role: string;
  email?: string;
  scope?: string; // e.g. "creator list", "content", "reporting"
}

/** A stage template (the 12 canonical stages), global (platform_accounts_id=0). */
export interface StageDef {
  stageNo: number;
  name: string;
  objective: string;
  ownerRole: WorkflowRole;
  gateRole: ApproverRole;
  requiredInputs: string[];
  completionCriteria: string[];
  escalationTriggers: string[];
  unlocksStageNo: number | null;
}

/** A stage instance on a specific campaign. */
export interface CampaignStage {
  id: string;
  campaignId: string;
  stageNo: number;
  status: StageStatus;
  dueDate: string | null;
  ownerUserId: string | null;
  missingInfo: string[];
  nextAction: string;
  /** Free-form stage payload (form values, drafts, notes). */
  stageData: Record<string, unknown>;
  startedOn: string | null;
  completedOn: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Creator {
  id: string;
  handle: string;
  platforms: string[];
  agencyContact: string;
  legalPayeeRef: string;
  unionStatus: string;
  category: string;
  audienceMetrics: Record<string, unknown>;
  eligibilityFlags: string[];
  priorHistory: string;
  createdAt: string;
}

export type CreatorLinkStatus =
  | 'prospect'
  | 'shortlisted'
  | 'approved'
  | 'contacted'
  | 'interested'
  | 'negotiating'
  | 'locked'
  | 'contracted'
  | 'declined'
  | 'dropped';

/** Creator participation state within a campaign (brief "Creator state"). */
export interface CampaignCreator {
  id: string;
  campaignId: string;
  creatorId: string;
  creator?: Creator;
  status: CreatorLinkStatus;
  rate: number | null;
  fitScore: number | null;
  riskFlags: RiskFlag[];
  outreachStatus: string;
  contractStatus: string;
  contentStatus: string;
  analyticsStatus: string;
  paymentStatus: PaymentStatus;
  createdAt: string;
  updatedAt: string;
}

export interface RiskFlag {
  category: string;
  severity: RiskSeverity;
  detail: string;
}

export type RiskSeverity = 'low' | 'medium' | 'high' | 'critical';

// ---- Approvals (brief section 3) ----------------------------------

export type ApprovalDecision =
  | 'pending'
  | 'approve'
  | 'edit'
  | 'reject'
  | 'request_changes'
  | 'escalate';

export interface Approval {
  id: string;
  campaignId: string;
  stageId: string | null;
  stageNo: number | null;
  creatorId: string | null;
  itemType: string;
  title: string;
  draftOutput: string;
  sourceData: Record<string, unknown>;
  aiRecommendation: string;
  riskFlags: RiskFlag[];
  missingInfo: string[];
  requiredRole: ApproverRole;
  decision: ApprovalDecision;
  /** For client-gated items resolved by staff-proxy: who the client contact was. */
  clientContact: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
  notes: string;
  fileRef: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

// ---- Tasks (brief "Task state") -----------------------------------

export type TaskStatus = 'open' | 'in_progress' | 'blocked' | 'done';

export interface CampaignTask {
  id: string;
  campaignId: string;
  stageNo: number | null;
  title: string;
  ownerUserId: string | null;
  dueDate: string | null;
  status: TaskStatus;
  blocker: string;
  nextAction: string;
  approvalRequired: boolean;
  createdAt: string;
  updatedAt: string;
}

// ---- AI analyses (RAG / audits) -----------------------------------

export type AiAnalysisType =
  | 'term_extraction'
  | 'scope_compare'
  | 'campaign_summary'
  | 'risk_gaps_audit'
  | 'brand_safety'
  | 'budget_impact'
  | 'contract_check'
  | 'brief_draft'
  | 'disclosure_check'
  | 'metric_extraction'
  | 'report_narrative'
  | 'invoice_match'
  | 'escalation_audit'
  | 'outreach_draft';

export type AiAnalysisStatus = 'draft' | 'accepted' | 'rejected';

export interface AiAnalysis {
  id: string;
  campaignId: string;
  stageNo: number | null;
  analysisType: AiAnalysisType;
  inputCriteria: string;
  sourceRefs: string[];
  result: string;
  resultData: Record<string, unknown> | null;
  riskScore: number | null;
  flags: RiskFlag[];
  status: AiAnalysisStatus;
  createdBy: string;
  createdAt: string;
}

// ---- Audit log (brief section 8) ----------------------------------

export interface AuditEntry {
  id: string;
  campaignId: string;
  stageNo: number | null;
  actor: string; // user id or 'AI'
  actionType: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  sourceData: Record<string, unknown> | null;
  createdAt: string;
}

// ---- Files --------------------------------------------------------

export interface FileRef {
  id: string;
  filename: string;
  mimeType?: string;
  vectorized?: boolean;
  role?: 'input' | 'output';
  entityType?: string;
  entityId?: string;
  createdAt?: string;
}

// ---- Role assignment (admin) --------------------------------------

export interface RoleAssignment {
  id: string;
  userId: string;
  role: UserRole;
  grantedBy?: string;
  grantedAt?: string;
}

// ---- API error ----------------------------------------------------

export interface ApiError {
  status: number;
  message: string;
  code: string;
}
