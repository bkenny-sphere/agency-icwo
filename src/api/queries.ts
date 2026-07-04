import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { ords } from '@/api/ords';
import type {
  AiAnalysisStatus,
  AiAnalysisType,
  Approval,
  ApprovalDecision,
  ApproverRole,
  Campaign,
  CampaignCreator,
  CampaignStage,
  CampaignStatus,
  CampaignTimeline,
  CreatorLinkStatus,
  RiskFlag,
  StageStatus,
  TaskStatus,
} from '@/api/types';
import { getStageDef } from '@/lib/stages';

/* ---------------------------- query keys --------------------------- */

export const queryKeys = {
  users: ['users'] as const,
  directory: ['directory'] as const,
  roleAssignments: ['role-assignments'] as const,
  campaigns: ['campaigns'] as const,
  campaign: (id: string) => ['campaigns', id] as const,
  stages: (campaignId: string) => ['campaigns', campaignId, 'stages'] as const,
  tasks: (campaignId: string) => ['campaigns', campaignId, 'tasks'] as const,
  campaignCreators: (campaignId: string) => ['campaigns', campaignId, 'creators'] as const,
  creators: ['creators'] as const,
  audit: (campaignId: string) => ['campaigns', campaignId, 'audit'] as const,
  analyses: (campaignId: string, stageNo?: number | null) =>
    ['campaigns', campaignId, 'analyses', stageNo ?? 'all'] as const,
  campaignFiles: (campaignId: string) => ['campaigns', campaignId, 'files'] as const,
  entityFiles: (entityType: string, entityId: string) =>
    ['entity-files', entityType, entityId] as const,
  approvals: ['approvals'] as const,
  campaignApprovals: (campaignId: string) => ['approvals', campaignId] as const,
};

/** Map a stage number to the campaign-level status label. */
const STAGE_TO_CAMPAIGN_STATUS: Record<number, CampaignStatus> = {
  1: 'intake',
  2: 'kickoff',
  3: 'sourcing',
  4: 'outreach',
  5: 'negotiation',
  6: 'contracting',
  7: 'briefing',
  8: 'content_review',
  9: 'go_live',
  10: 'analytics',
  11: 'reporting',
  12: 'payment',
};

function invalidateCampaign(qc: QueryClient, campaignId: string) {
  qc.invalidateQueries({ queryKey: queryKeys.campaign(campaignId) });
  qc.invalidateQueries({ queryKey: queryKeys.stages(campaignId) });
  qc.invalidateQueries({ queryKey: queryKeys.audit(campaignId) });
  qc.invalidateQueries({ queryKey: queryKeys.campaignApprovals(campaignId) });
  qc.invalidateQueries({ queryKey: queryKeys.approvals });
  qc.invalidateQueries({ queryKey: queryKeys.campaigns });
}

/* ------------------------------ users ------------------------------ */

export function useDirectory() {
  return useQuery({ queryKey: queryKeys.directory, queryFn: () => ords.listDirectory() });
}

export function useRoleAssignments() {
  return useQuery({
    queryKey: queryKeys.roleAssignments,
    queryFn: () => ords.listRoleAssignments(),
  });
}

export function useSetUserRoles() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Parameters<typeof ords.setUserRoles>[0]) => ords.setUserRoles(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.roleAssignments });
      qc.invalidateQueries({ queryKey: queryKeys.directory });
    },
  });
}

/* ---------------------------- campaigns ---------------------------- */

export function useCampaigns() {
  return useQuery({ queryKey: queryKeys.campaigns, queryFn: () => ords.listCampaigns() });
}

export function useCampaign(id: string) {
  return useQuery({
    queryKey: queryKeys.campaign(id),
    queryFn: () => ords.getCampaign(id),
    enabled: !!id,
  });
}

export function useCreateCampaign() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: Parameters<typeof ords.createCampaign>[0] & { actor: string }) => {
      const { actor, ...payload } = data;
      const campaign = await ords.createCampaign(payload);
      // Materialize the 12 stages and open stage 1.
      await ords.ensureStages(campaign.id);
      await ords.logAudit({
        campaignId: campaign.id,
        stageNo: 1,
        actor,
        actionType: 'campaign.created',
        entityType: 'campaign',
        entityId: campaign.id,
        summary: `Campaign created for ${campaign.client}`,
        after: { client: campaign.client, objective: campaign.objective },
      });
      return campaign;
    },
    onSuccess: (campaign) => {
      qc.invalidateQueries({ queryKey: queryKeys.campaigns });
      qc.invalidateQueries({ queryKey: queryKeys.stages(campaign.id) });
    },
  });
}

export function useUpdateCampaign(campaignId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<Campaign>) => ords.updateCampaign(campaignId, data),
    onSuccess: () => invalidateCampaign(qc, campaignId),
  });
}

export function useArchiveCampaign() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { campaign: Campaign; actor: string }) => {
      const { campaign, actor } = input;
      await ords.archiveCampaign(campaign.id);
      await ords.logAudit({
        campaignId: campaign.id,
        stageNo: campaign.currentStageNo,
        actor,
        actionType: 'campaign.archived',
        entityType: 'campaign',
        entityId: campaign.id,
        summary: `Campaign archived (${campaign.client})`,
      });
    },
    onSuccess: (_r, input) => {
      qc.invalidateQueries({ queryKey: queryKeys.campaigns });
      qc.invalidateQueries({ queryKey: queryKeys.campaign(input.campaign.id) });
    },
  });
}

export function useRestoreCampaign() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { campaign: Campaign; actor: string }) => {
      const { campaign, actor } = input;
      const status = STAGE_TO_CAMPAIGN_STATUS[campaign.currentStageNo] ?? 'intake';
      await ords.restoreCampaign(campaign.id, status);
      await ords.logAudit({
        campaignId: campaign.id,
        stageNo: campaign.currentStageNo,
        actor,
        actionType: 'campaign.restored',
        entityType: 'campaign',
        entityId: campaign.id,
        summary: `Campaign restored to ${status} (${campaign.client})`,
      });
    },
    onSuccess: (_r, input) => {
      qc.invalidateQueries({ queryKey: queryKeys.campaigns });
      qc.invalidateQueries({ queryKey: queryKeys.campaign(input.campaign.id) });
    },
  });
}

/**
 * Permanently delete a campaign + its operational children. Audit-logs the
 * purge first (SICWO_AUDIT_LOG is not cascaded, so the record survives).
 */
export function useDeleteCampaign() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { campaign: Campaign; actor: string }) => {
      const { campaign, actor } = input;
      await ords.logAudit({
        campaignId: campaign.id,
        stageNo: campaign.currentStageNo,
        actor,
        actionType: 'campaign.deleted',
        entityType: 'campaign',
        entityId: campaign.id,
        summary: `Campaign permanently deleted (${campaign.client})`,
      });
      await ords.deleteCampaign(campaign.id);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.campaigns }),
  });
}

/* ------------------------------ stages ----------------------------- */

export function useStages(campaignId: string) {
  return useQuery({
    queryKey: queryKeys.stages(campaignId),
    queryFn: () => ords.ensureStages(campaignId),
    enabled: !!campaignId,
  });
}

export function useUpdateStageData(campaignId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      stage: CampaignStage;
      stageData?: Record<string, unknown>;
      missingInfo?: string[];
      nextAction?: string;
      dueDate?: string | null;
      ownerUserId?: string | null;
      status?: StageStatus;
      actor: string;
    }) => {
      const { stage, actor, ...patch } = input;
      const updated = await ords.updateStage(stage.id, patch);
      await ords.logAudit({
        campaignId,
        stageNo: stage.stageNo,
        actor,
        actionType: 'stage.updated',
        entityType: 'stage',
        entityId: stage.id,
        summary: `Stage ${stage.stageNo} updated`,
      });
      return updated;
    },
    onSuccess: () => invalidateCampaign(qc, campaignId),
  });
}

/**
 * Route a stage to its human gate: flips to `ready_for_review` and opens an
 * approval item for the required role (with the AI draft + source data + risk
 * flags attached). The stage will not advance until the gate acts.
 */
export function useSubmitStageForReview(campaignId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      stage: CampaignStage;
      actor: string;
      draftOutput?: string;
      aiRecommendation?: string;
      sourceData?: Record<string, unknown>;
      riskFlags?: RiskFlag[];
      overrideGateRole?: ApproverRole;
    }) => {
      const { stage, actor } = input;
      const def = getStageDef(stage.stageNo);
      const requiredRole = input.overrideGateRole ?? def?.gateRole ?? 'pm';

      await ords.updateStage(stage.id, { status: 'ready_for_review' });
      const approval = await ords.createApproval({
        campaignId,
        stageId: stage.id,
        stageNo: stage.stageNo,
        itemType: `stage_${stage.stageNo}_gate`,
        title: `${def?.name ?? `Stage ${stage.stageNo}`} — approval`,
        draftOutput: input.draftOutput ?? '',
        aiRecommendation: input.aiRecommendation ?? '',
        sourceData: input.sourceData ?? {},
        riskFlags: input.riskFlags ?? [],
        missingInfo: stage.missingInfo ?? [],
        requiredRole,
      });
      await ords.logAudit({
        campaignId,
        stageNo: stage.stageNo,
        actor,
        actionType: 'stage.submitted_for_review',
        entityType: 'stage',
        entityId: stage.id,
        summary: `Stage ${stage.stageNo} routed to ${requiredRole} for approval`,
      });
      return approval;
    },
    onSuccess: () => invalidateCampaign(qc, campaignId),
  });
}

/**
 * Complete an approved stage: marks it `complete`, opens the next stage, and
 * advances the campaign status/current-stage pointer. Never runs unless the
 * stage is already `approved` (enforced by canComplete on the caller side).
 */
export function useCompleteStage(campaignId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { stage: CampaignStage; stages: CampaignStage[]; actor: string }) => {
      const { stage, stages, actor } = input;
      const def = getStageDef(stage.stageNo);
      await ords.updateStage(stage.id, {
        status: 'complete',
        completedOn: new Date().toISOString(),
      });

      const nextNo = def?.unlocksStageNo ?? null;
      if (nextNo != null) {
        const next = stages.find((s) => s.stageNo === nextNo);
        if (next && next.status === 'not_started') {
          await ords.updateStage(next.id, {
            status: 'in_progress',
            startedOn: new Date().toISOString(),
          });
        }
        await ords.updateCampaign(campaignId, {
          currentStageNo: nextNo,
          status: STAGE_TO_CAMPAIGN_STATUS[nextNo],
        });
      } else {
        await ords.updateCampaign(campaignId, { status: 'archived' });
      }

      await ords.logAudit({
        campaignId,
        stageNo: stage.stageNo,
        actor,
        actionType: 'stage.completed',
        entityType: 'stage',
        entityId: stage.id,
        summary: `Stage ${stage.stageNo} completed${nextNo ? `, unlocked stage ${nextNo}` : ', campaign closed'}`,
      });
    },
    onSuccess: () => invalidateCampaign(qc, campaignId),
  });
}

/* ---------------------------- approvals ---------------------------- */

export function useApprovals(pendingOnly = false) {
  return useQuery({
    queryKey: [...queryKeys.approvals, pendingOnly] as const,
    queryFn: () => ords.listApprovals({ pendingOnly }),
  });
}

export function useCampaignApprovals(campaignId: string) {
  return useQuery({
    queryKey: queryKeys.campaignApprovals(campaignId),
    queryFn: () => ords.listApprovals({ campaignId }),
    enabled: !!campaignId,
  });
}

/**
 * Record an approval decision. On `approve`, flips the linked stage to
 * `approved` (ready to be completed). Rejections / change-requests send the
 * stage back to `in_progress`. Every decision is audit-logged.
 */
export function useDecideApproval() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      approval: Approval;
      decision: ApprovalDecision;
      actor: string;
      notes?: string;
      clientContact?: string | null;
      stage?: CampaignStage;
    }) => {
      const { approval, decision, actor } = input;
      await ords.decideApproval(approval.id, {
        decision,
        decidedBy: actor,
        notes: input.notes,
        clientContact: input.clientContact,
      });

      if (input.stage) {
        if (decision === 'approve' || decision === 'edit') {
          await ords.updateStage(input.stage.id, { status: 'approved' });
        } else if (decision === 'reject' || decision === 'request_changes') {
          await ords.updateStage(input.stage.id, { status: 'in_progress' });
        } else if (decision === 'escalate') {
          await ords.updateStage(input.stage.id, { status: 'blocked' });
        }
      }

      await ords.logAudit({
        campaignId: approval.campaignId,
        stageNo: approval.stageNo,
        actor,
        actionType: `approval.${decision}`,
        entityType: 'approval',
        entityId: approval.id,
        summary: `${input.clientContact ? `Client (${input.clientContact}) via staff` : actor} recorded "${decision}" on ${approval.title}`,
        sourceData: approval.sourceData,
      });
    },
    onSuccess: (_r, input) => invalidateCampaign(qc, input.approval.campaignId),
  });
}

/* ------------------------------ tasks ------------------------------ */

export function useTasks(campaignId: string) {
  return useQuery({
    queryKey: queryKeys.tasks(campaignId),
    queryFn: () => ords.listTasks(campaignId),
    enabled: !!campaignId,
  });
}

export function useCreateTask(campaignId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Parameters<typeof ords.createTask>[0]) => ords.createTask(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.tasks(campaignId) }),
  });
}

export function useUpdateTask(campaignId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; status?: TaskStatus; blocker?: string; nextAction?: string; ownerUserId?: string | null; dueDate?: string | null }) => {
      const { id, ...data } = input;
      return ords.updateTask(id, data);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.tasks(campaignId) }),
  });
}

/* ---------------------------- creators ----------------------------- */

export function useCampaignCreators(campaignId: string) {
  return useQuery({
    queryKey: queryKeys.campaignCreators(campaignId),
    queryFn: () => ords.listCampaignCreators(campaignId),
    enabled: !!campaignId,
  });
}

export function useUpdateCampaignCreator(campaignId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; status?: CreatorLinkStatus; rate?: number | null; fitScore?: number | null; riskFlags?: RiskFlag[] } & Partial<CampaignCreator>) => {
      const { id, ...data } = input;
      return ords.updateCampaignCreator(id, data);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.campaignCreators(campaignId) }),
  });
}

/* ------------------------------ audit ------------------------------ */

export function useAudit(campaignId: string) {
  return useQuery({
    queryKey: queryKeys.audit(campaignId),
    queryFn: () => ords.listAudit(campaignId),
    enabled: !!campaignId,
  });
}

/* -------------------------------- AI ------------------------------- */

export function useAnalyses(campaignId: string, stageNo?: number | null) {
  return useQuery({
    queryKey: queryKeys.analyses(campaignId, stageNo),
    queryFn: () => ords.listAnalyses(campaignId, stageNo),
    enabled: !!campaignId,
  });
}

export function useRunAnalysis(campaignId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      stageNo?: number | null;
      analysisType: AiAnalysisType;
      inputCriteria: string;
      sourceRefs?: string[];
      contextData?: Record<string, unknown>;
      actor: string;
    }) => {
      const { actor, ...runInput } = input;
      const analysis = await ords.runAnalysis({ campaignId, ...runInput });
      await ords.logAudit({
        campaignId,
        stageNo: input.stageNo ?? null,
        actor: 'AI',
        actionType: `ai.${input.analysisType}`,
        entityType: 'ai_analysis',
        entityId: analysis.id,
        summary: `AI ${input.analysisType.replace(/_/g, ' ')} generated (requested by ${actor})`,
        sourceData: { criteria: input.inputCriteria, sourceRefs: input.sourceRefs },
      });
      return analysis;
    },
    onSuccess: (_a, input) => {
      qc.invalidateQueries({ queryKey: queryKeys.analyses(campaignId, input.stageNo) });
      qc.invalidateQueries({ queryKey: queryKeys.audit(campaignId) });
    },
  });
}

export function useSetAnalysisStatus(campaignId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; status: AiAnalysisStatus; stageNo?: number | null }) =>
      ords.setAnalysisStatus(input.id, input.status),
    onSuccess: (_r, input) =>
      qc.invalidateQueries({ queryKey: queryKeys.analyses(campaignId, input.stageNo) }),
  });
}

/* ------------------------------ files ------------------------------ */

export function useCampaignFiles(campaignId: string) {
  return useQuery({
    queryKey: queryKeys.campaignFiles(campaignId),
    queryFn: () => ords.listCampaignFiles(campaignId),
    enabled: !!campaignId,
  });
}

export function useEntityFiles(entityType: string, entityId: string) {
  return useQuery({
    queryKey: queryKeys.entityFiles(entityType, entityId),
    queryFn: () => ords.listEntityFiles(entityType, entityId),
    enabled: !!entityId,
  });
}
