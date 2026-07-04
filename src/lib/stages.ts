import type { StageDef, StageStatus, CampaignStage, ApproverRole } from '@/api/types';

/**
 * The canonical 12-stage master workflow (brief "Application Workflow"). This
 * is the client-side source of truth and mirrors the seed rows in
 * SICWO_STAGE_DEFS (platform_accounts_id = 0). The engine reads these for
 * required inputs, owner/gate roles, completion criteria and escalation
 * triggers; per-campaign progress lives in SICWO_CAMPAIGN_STAGES.
 */
export const STAGE_DEFS: StageDef[] = [
  {
    stageNo: 1,
    name: 'Campaign Intake From Signed Scope',
    objective: 'Convert signed scope into a clean execution-ready campaign summary.',
    ownerRole: 'pm',
    gateRole: 'leadership',
    requiredInputs: [
      'Signed agreement / SOW',
      'Approved budget',
      'Campaign objective',
      'Platforms and deliverables',
      'Creator count and criteria',
      'Usage and exclusivity terms',
      'Timeline',
      'Approval contacts',
      'Reporting requirements',
      'Payment terms',
      'Compliance/legal restrictions',
    ],
    completionCriteria: [
      'Summary approved by Ops',
      'Missing critical items resolved or logged',
      'Kickoff materials ready',
    ],
    escalationTriggers: [
      'Missing or contradictory scope terms',
      'Usage or exclusivity unclear',
      'Deposit/payment terms unclear',
      'Timeline appears unworkable',
      'Budget or margin risk',
    ],
    unlocksStageNo: 2,
  },
  {
    stageNo: 2,
    name: 'Internal Campaign Kickoff',
    objective: 'Turn approved scope into an execution plan with owners, dates, tools, and approval paths.',
    ownerRole: 'pm',
    gateRole: 'leadership',
    requiredInputs: [
      'Campaign summary',
      'Approved budget',
      'Creator criteria',
      'Deliverables',
      'Timeline',
      'Usage rights',
      'Approval flow',
      'Reporting requirements',
      'Payment terms',
    ],
    completionCriteria: [
      'Owners assigned',
      'Tracker active',
      'Timeline approved',
      'Blockers logged',
      'Campaign ready for sourcing or client kickoff',
    ],
    escalationTriggers: [
      'Go-live date cannot be met',
      'Owner not assigned',
      'Client approval process unclear',
      'Required brief/materials missing',
      'Legal or finance issue blocks execution',
    ],
    unlocksStageNo: 3,
  },
  {
    stageNo: 3,
    name: 'Creator Sourcing and Vetting',
    objective: 'Build a qualified creator list that fits campaign goals, client requirements, budget, and brand safety needs.',
    ownerRole: 'pm',
    gateRole: 'client',
    requiredInputs: [
      'Target creator profile',
      'Platform requirements',
      'Audience requirements',
      'Budget per creator',
      'Deliverables',
      'Usage rights',
      'Brand safety restrictions',
      'Geography/device rules',
      'Category conflicts',
      'Timeline',
    ],
    completionCriteria: [
      'Shortlist approved by PM and required human/client gate',
      'Known risks logged',
    ],
    escalationTriggers: [
      'High-value or sensitive creator choice',
      'Brand safety flag unresolved',
      'Client approval required but pending',
    ],
    unlocksStageNo: 4,
  },
  {
    stageNo: 4,
    name: 'Creator Outreach',
    objective: 'Contact approved creators or agents, confirm interest, collect rates, confirm availability, and gather open questions.',
    ownerRole: 'pm',
    gateRole: 'pm',
    requiredInputs: [
      'Approved creator list',
      'Outreach template',
      'Campaign overview',
      'Deliverables',
      'Timeline',
      'Usage rights',
      'Brief summary',
      'Rate guidance',
      'Contracting/disclosure requirements',
    ],
    completionCriteria: [
      'Creator response status captured',
      'Open questions logged',
      'Viable interested creators ready for negotiation',
    ],
    escalationTriggers: [
      'Non-standard ask',
      'Relationship-sensitive response',
      'Rate outside guidance',
      'Usage or timeline concern',
      'Creator requests terms before approval',
    ],
    unlocksStageNo: 5,
  },
  {
    stageNo: 5,
    name: 'Negotiation and Creator Lock',
    objective: 'Finalize creator participation terms before contracting.',
    ownerRole: 'pm',
    gateRole: 'leadership',
    requiredInputs: [
      'Creator rate',
      'Deliverables',
      'Usage rights',
      'Paid media/whitelisting needs',
      'Exclusivity terms',
      'Timeline',
      'Revision rounds',
      'Approval process',
      'Budget remaining',
    ],
    completionCriteria: ['Final terms approved by required human gate and logged in tracker'],
    escalationTriggers: [
      'Budget or margin breach',
      'Paid usage/whitelisting not in scope',
      'Exclusivity issue',
      'Creator asks for legal redlines',
      'Material concession needed',
    ],
    unlocksStageNo: 6,
  },
  {
    stageNo: 6,
    name: 'Contracting',
    objective: 'Execute creator agreements that match approved terms.',
    ownerRole: 'legal',
    gateRole: 'legal',
    requiredInputs: [
      'Creator platform name/alias',
      'Legal name or entity',
      'Creator or agent contact',
      'Entity type and address',
      'Fee',
      'Deliverables',
      'Usage term',
      'Exclusivity',
      'Timeline',
      'Payment terms',
      'Union status',
      'Non-standard terms',
    ],
    completionCriteria: [
      'Signed agreement received',
      'Required legal fields complete',
      'Creator cleared in tracker',
    ],
    escalationTriggers: [
      'Redline touches usage, exclusivity, indemnity, payment, union status, or deliverables',
      'Contract missing key info',
      'Creator wants to start without signature',
    ],
    unlocksStageNo: 7,
  },
  {
    stageNo: 7,
    name: 'Creative Briefing',
    objective: 'Turn strategy and client requirements into creator-ready instructions.',
    ownerRole: 'pm',
    gateRole: 'client',
    requiredInputs: [
      'Approved creative brief or client materials',
      'Objective',
      'Required talking points',
      "Do's and don'ts",
      'Platform rules',
      'Posting instructions',
      'Disclosure language',
      'CTA/link/audio requirements',
      'Submission deadline',
      'Go-live window',
    ],
    completionCriteria: [
      'Brief approved and sent',
      'Submission tracker active',
      'Creator deadlines confirmed',
    ],
    escalationTriggers: [
      'Required claim needs legal/client approval',
      'Brief conflicts with signed scope',
      'Posting rules unclear',
      'Creator asks question that changes scope',
    ],
    unlocksStageNo: 8,
  },
  {
    stageNo: 8,
    name: 'Content Submission and Review',
    objective: 'Review creator content against the brief, route approvals, and manage revisions before go-live.',
    ownerRole: 'pm',
    gateRole: 'client',
    requiredInputs: [
      'Creator submission',
      'Brief',
      'Review checklist',
      'Client approval process',
      'Revision rules',
      'Posting deadline',
    ],
    completionCriteria: [
      'Content approved by required human/client gates',
      'Go-live clearance logged',
    ],
    escalationTriggers: [
      'Content posted before approval',
      'Disclosure missing',
      'Unlicensed audio',
      'Prohibited claim or visual',
      'Client feedback creates scope creep',
      'Creator disputes revision',
    ],
    unlocksStageNo: 9,
  },
  {
    stageNo: 9,
    name: 'Go-Live Coordination',
    objective: 'Coordinate publishing, collect links, verify live content, and handle launch issues.',
    ownerRole: 'pm',
    gateRole: 'pm',
    requiredInputs: [
      'Approved content',
      'Posting instructions',
      'Go-live window',
      'Final caption/hashtag/link requirements',
      'Disclosure requirements',
      'Live link process',
    ],
    completionCriteria: [
      'All posts live or exceptions logged',
      'Links verified',
      'Client update sent',
      'Tracker complete',
    ],
    escalationTriggers: [
      'Late post',
      'Wrong asset/caption/link',
      'Disclosure missing',
      'Client needs immediate notification',
      'Make-good or payment hold may be needed',
    ],
    unlocksStageNo: 10,
  },
  {
    stageNo: 10,
    name: 'Analytics Collection',
    objective: 'Collect and normalize post performance data for reporting and payment closeout.',
    ownerRole: 'pm',
    gateRole: 'pm',
    requiredInputs: [
      'Live links',
      'Required metrics',
      'Reporting deadlines',
      'Platform access if available',
      'Creator screenshot requirements',
      'Client reporting format',
    ],
    completionCriteria: [
      'Required analytics verified and stored',
      'Missing-data exceptions logged',
      'Report tables ready',
    ],
    escalationTriggers: [
      'Metrics missing past deadline',
      'Screenshot unclear',
      'Numbers appear inconsistent',
      'Creator non-responsive',
      'Analytics tied to payment but incomplete',
    ],
    unlocksStageNo: 11,
  },
  {
    stageNo: 11,
    name: 'Client Reporting and Closeout',
    objective: 'Deliver final results, document learnings, and prepare follow-up opportunities.',
    ownerRole: 'pm',
    gateRole: 'leadership',
    requiredInputs: [
      'Final analytics',
      'Objective',
      'Creator list',
      'Live links',
      'Content examples',
      'Timeline notes',
      'Issues/learnings',
      'Client reporting format',
      'Budget actuals if needed',
    ],
    completionCriteria: [
      'Client report approved and sent',
      'Internal closeout notes stored',
      'Renewal/case-study items logged',
    ],
    escalationTriggers: [
      'Results miss goals',
      'Sensitive issue needs careful framing',
      'Client relationship risk',
      'Case study request',
      'Renewal opportunity requires sales/leadership',
    ],
    unlocksStageNo: 12,
  },
  {
    stageNo: 12,
    name: 'Creator Payment and Finance Closeout',
    objective: 'Confirm fulfillment, process creator payments, reconcile actuals, and close the campaign financially.',
    ownerRole: 'finance',
    gateRole: 'finance',
    requiredInputs: [
      'Signed contract',
      'Invoice',
      'Tax/payment forms',
      'Live links',
      'Analytics if required',
      'Approved fee',
      'Payment terms',
      'Deductions or adjustments',
    ],
    completionCriteria: [
      'Payments approved or scheduled',
      'Actuals reconciled',
      'Exceptions logged',
      'Campaign financially closed',
    ],
    escalationTriggers: [
      'Invoice does not match terms',
      'Payment docs missing',
      'Creator requests early payment',
      'Dispute raised',
      'Client payment dependency unresolved',
      'Sensitive banking issue',
    ],
    unlocksStageNo: null,
  },
];

export function getStageDef(stageNo: number): StageDef | undefined {
  return STAGE_DEFS.find((s) => s.stageNo === stageNo);
}

/** Human-readable label for the workflow role that gates a stage. */
export const GATE_ROLE_LABELS: Record<ApproverRole, string> = {
  leadership: 'Leadership / Director',
  pm: 'Project Management',
  legal: 'Legal',
  finance: 'Finance',
  client: 'Client',
};

/**
 * Whether a stage may transition into `target`, given the current status. The
 * engine also enforces completion/approval preconditions (see canAdvance).
 */
const ALLOWED_TRANSITIONS: Record<StageStatus, StageStatus[]> = {
  not_started: ['in_progress', 'blocked'],
  in_progress: ['blocked', 'ready_for_review', 'not_started'],
  blocked: ['in_progress', 'ready_for_review'],
  ready_for_review: ['approved', 'in_progress', 'blocked'],
  approved: ['complete', 'in_progress'],
  complete: [],
};

export function canTransition(from: StageStatus, to: StageStatus): boolean {
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

export interface StageReadiness {
  ready: boolean;
  reasons: string[];
}

/**
 * Determine whether a stage instance is ready to move to `ready_for_review`.
 * The app must never advance a campaign just because a task exists — required
 * inputs must be present and the missing-info list must be clear.
 */
export function evaluateReadiness(stage: CampaignStage): StageReadiness {
  const def = getStageDef(stage.stageNo);
  const reasons: string[] = [];
  if (!def) return { ready: false, reasons: ['Unknown stage'] };

  const data = stage.stageData ?? {};
  const provided = (data.providedInputs as string[] | undefined) ?? [];
  const missingRequired = def.requiredInputs.filter((input) => !provided.includes(input));
  for (const m of missingRequired) reasons.push(`Missing required input: ${m}`);
  for (const m of stage.missingInfo ?? []) reasons.push(`Open missing-info item: ${m}`);

  return { ready: reasons.length === 0, reasons };
}

/**
 * Whether a stage may be marked `complete` (and thus unlock the next stage).
 * Requires an `approved` status, which in turn requires the correct human gate
 * to have recorded an approval (enforced when we flip to `approved`).
 */
export function canComplete(stage: CampaignStage): StageReadiness {
  const reasons: string[] = [];
  if (stage.status !== 'approved') {
    reasons.push('Stage must be approved by the required human gate before completion');
  }
  return { ready: reasons.length === 0, reasons };
}
