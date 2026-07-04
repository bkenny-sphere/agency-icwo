import type { Approval, ApprovalDecision, ApproverRole, RiskFlag } from '../types';
import { col, fetchList, genId, getOne, json, num, sicwoClient, str, type OrdsRow } from './http';

export function mapApproval(row: OrdsRow): Approval {
  return {
    id: str(col(row, 'id') ?? col(row, 'uuid')),
    campaignId: str(col(row, 'campaign_id')),
    stageId: str(col(row, 'stage_id')) || null,
    stageNo: num(col(row, 'stage_no')),
    creatorId: str(col(row, 'creator_id')) || null,
    itemType: str(col(row, 'item_type')),
    title: str(col(row, 'title')),
    draftOutput: str(col(row, 'draft_output')),
    sourceData: json<Record<string, unknown>>(col(row, 'source_data'), {}),
    aiRecommendation: str(col(row, 'ai_recommendation')),
    riskFlags: json<RiskFlag[]>(col(row, 'risk_flags'), []),
    missingInfo: json<string[]>(col(row, 'missing_info'), []),
    requiredRole: (str(col(row, 'required_role')) || 'pm') as ApproverRole,
    decision: (str(col(row, 'decision')) || 'pending') as ApprovalDecision,
    clientContact: str(col(row, 'client_contact')) || null,
    decidedBy: str(col(row, 'decided_by')) || null,
    decidedAt: str(col(row, 'decided_at')) || null,
    notes: str(col(row, 'notes')),
    fileRef: str(col(row, 'file_ref')) || null,
    createdBy: str(col(row, 'created_by')),
    createdAt: str(col(row, 'created_on')) || new Date().toISOString(),
    updatedAt: str(col(row, 'last_updated_on')) || new Date().toISOString(),
  };
}

export async function listApprovals(filter?: {
  campaignId?: string;
  pendingOnly?: boolean;
}): Promise<Approval[]> {
  const q: Record<string, unknown> = {};
  if (filter?.campaignId) q.campaign_id = filter.campaignId;
  if (filter?.pendingOnly) q.decision = 'pending';
  const rows = await fetchList(sicwoClient, '/approvals', {
    q: Object.keys(q).length ? q : undefined,
  });
  return rows.map(mapApproval).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getApproval(id: string): Promise<Approval> {
  const row = await getOne(sicwoClient, '/approvals', id);
  if (!row) throw { status: 404, message: 'Approval not found', code: 'NOT_FOUND' };
  return mapApproval(row);
}

export async function createApproval(data: {
  campaignId: string;
  stageId?: string | null;
  stageNo?: number | null;
  creatorId?: string | null;
  itemType: string;
  title: string;
  draftOutput?: string;
  sourceData?: Record<string, unknown>;
  aiRecommendation?: string;
  riskFlags?: RiskFlag[];
  missingInfo?: string[];
  requiredRole: ApproverRole;
}): Promise<Approval> {
  const uuid = genId('apr');
  const created = await sicwoClient.post<OrdsRow>('/approvals', {
    uuid,
    campaign_id: data.campaignId,
    stage_id: data.stageId ?? null,
    stage_no: data.stageNo ?? null,
    creator_id: data.creatorId ?? null,
    item_type: data.itemType,
    title: data.title,
    draft_output: data.draftOutput ?? '',
    source_data: JSON.stringify(data.sourceData ?? {}),
    ai_recommendation: data.aiRecommendation ?? '',
    risk_flags: JSON.stringify(data.riskFlags ?? []),
    missing_info: JSON.stringify(data.missingInfo ?? []),
    required_role: data.requiredRole,
    decision: 'pending',
  });
  return mapApproval(created ?? { uuid });
}

export async function decideApproval(
  id: string,
  data: {
    decision: ApprovalDecision;
    decidedBy: string;
    notes?: string;
    clientContact?: string | null;
  },
): Promise<Approval> {
  const updated = await sicwoClient.patch<OrdsRow>(`/approvals/${id}`, {
    decision: data.decision,
    decided_by: data.decidedBy,
    decided_at: new Date().toISOString(),
    notes: data.notes ?? '',
    client_contact: data.clientContact ?? null,
  });
  return mapApproval(updated ?? { uuid: id });
}
