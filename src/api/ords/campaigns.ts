import type {
  ApprovalContact,
  Campaign,
  CampaignStatus,
  CampaignTimeline,
  PaymentStatus,
} from '../types';
import { col, fetchList, genId, getOne, json, num, sicwoClient, str, type OrdsRow } from './http';

/** Child collections keyed by `campaign_id`, purged when a campaign is deleted. */
const CAMPAIGN_CHILD_PATHS = [
  '/campaign-stages',
  '/tasks',
  '/approvals',
  '/campaign-creators',
] as const;

export function mapCampaign(row: OrdsRow): Campaign {
  return {
    id: str(col(row, 'uuid') ?? col(row, 'id')),
    client: str(col(row, 'client')),
    objective: str(col(row, 'objective')),
    platforms: json<string[]>(col(row, 'platforms'), []),
    budget: num(col(row, 'budget')),
    timeline: json<CampaignTimeline>(col(row, 'timeline'), {}),
    usageTerms: str(col(row, 'usage_terms')),
    approvalContacts: json<ApprovalContact[]>(col(row, 'approval_contacts'), []),
    reportingFormat: str(col(row, 'reporting_format')),
    complianceRules: str(col(row, 'compliance_rules')),
    creatorCount: num(col(row, 'creator_count')),
    creatorCriteria: str(col(row, 'creator_criteria')),
    status: (str(col(row, 'status')) || 'intake') as CampaignStatus,
    paymentStatus: (str(col(row, 'payment_status')) || 'not_started') as PaymentStatus,
    currentStageNo: num(col(row, 'current_stage_no'), 1) ?? 1,
    createdBy: str(col(row, 'created_by')),
    createdAt: str(col(row, 'created_on')) || new Date().toISOString(),
    updatedAt: str(col(row, 'last_updated_on')) || new Date().toISOString(),
  };
}

/** Serialize a partial Campaign to the ORDS (snake_case + json) body. */
function toBody(data: Partial<Campaign>): OrdsRow {
  const body: OrdsRow = {};
  if (data.client !== undefined) body.client = data.client;
  if (data.objective !== undefined) body.objective = data.objective;
  if (data.platforms !== undefined) body.platforms = JSON.stringify(data.platforms);
  if (data.budget !== undefined) body.budget = data.budget;
  if (data.timeline !== undefined) body.timeline = JSON.stringify(data.timeline);
  if (data.usageTerms !== undefined) body.usage_terms = data.usageTerms;
  if (data.approvalContacts !== undefined)
    body.approval_contacts = JSON.stringify(data.approvalContacts);
  if (data.reportingFormat !== undefined) body.reporting_format = data.reportingFormat;
  if (data.complianceRules !== undefined) body.compliance_rules = data.complianceRules;
  if (data.creatorCount !== undefined) body.creator_count = data.creatorCount;
  if (data.creatorCriteria !== undefined) body.creator_criteria = data.creatorCriteria;
  if (data.status !== undefined) body.status = data.status;
  if (data.paymentStatus !== undefined) body.payment_status = data.paymentStatus;
  if (data.currentStageNo !== undefined) body.current_stage_no = data.currentStageNo;
  return body;
}

export async function listCampaigns(): Promise<Campaign[]> {
  const rows = await fetchList(sicwoClient, '/campaigns');
  return rows.map(mapCampaign).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getCampaign(id: string): Promise<Campaign> {
  const row = await getOne(sicwoClient, '/campaigns', id);
  if (!row) throw { status: 404, message: 'Campaign not found', code: 'NOT_FOUND' };
  return mapCampaign(row);
}

export async function createCampaign(data: {
  client: string;
  objective: string;
  platforms?: string[];
  budget?: number | null;
  timeline?: CampaignTimeline;
  creatorCount?: number | null;
  creatorCriteria?: string;
}): Promise<Campaign> {
  const uuid = genId('cmp');
  const created = await sicwoClient.post<OrdsRow>('/campaigns', {
    uuid,
    client: data.client,
    objective: data.objective,
    platforms: JSON.stringify(data.platforms ?? []),
    budget: data.budget ?? null,
    timeline: JSON.stringify(data.timeline ?? {}),
    creator_count: data.creatorCount ?? null,
    creator_criteria: data.creatorCriteria ?? '',
    status: 'intake',
    payment_status: 'not_started',
    current_stage_no: 1,
  });
  return mapCampaign(created ?? { uuid });
}

export async function updateCampaign(id: string, data: Partial<Campaign>): Promise<Campaign> {
  const updated = await sicwoClient.patch<OrdsRow>(`/campaigns/${id}`, toBody(data));
  return mapCampaign(updated ?? { uuid: id, ...toBody(data) });
}

/** Soft-archive: flips status to `archived` so it drops out of active views. */
export async function archiveCampaign(id: string): Promise<Campaign> {
  return updateCampaign(id, { status: 'archived' });
}

/** Restore an archived campaign to the status matching its current stage. */
export async function restoreCampaign(id: string, status: CampaignStatus): Promise<Campaign> {
  return updateCampaign(id, { status });
}

/** Best-effort purge of a campaign's `campaign_id`-keyed children (ignores failures). */
async function purgeChildren(campaignId: string): Promise<void> {
  for (const path of CAMPAIGN_CHILD_PATHS) {
    try {
      const rows = await fetchList(sicwoClient, path, { q: { campaign_id: campaignId } });
      await Promise.all(
        rows
          .map((r) => str(col(r, 'uuid') ?? col(r, 'id')))
          .filter(Boolean)
          .map((uuid) => sicwoClient.delete(`${path}/${uuid}`)),
      );
    } catch {
      // A missing/empty child collection shouldn't block the campaign delete.
    }
  }
}

/**
 * Permanently delete a campaign and its operational children (stages, tasks,
 * approvals, campaign-creators). Intended for purging junk/broken rows; prefer
 * `archiveCampaign` for normal cleanup so the audit trail is preserved.
 */
export async function deleteCampaign(id: string): Promise<void> {
  await purgeChildren(id);
  await sicwoClient.delete(`/campaigns/${id}`);
}
