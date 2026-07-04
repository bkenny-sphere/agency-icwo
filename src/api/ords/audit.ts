import type { AuditEntry } from '../types';
import { col, fetchList, genId, json, num, sicwoClient, str, type OrdsRow } from './http';

export function mapAudit(row: OrdsRow): AuditEntry {
  return {
    id: str(col(row, 'uuid') ?? col(row, 'id')),
    campaignId: str(col(row, 'campaign_id')),
    stageNo: num(col(row, 'stage_no')),
    actor: str(col(row, 'actor')),
    actionType: str(col(row, 'action_type')),
    entityType: str(col(row, 'entity_type')),
    entityId: str(col(row, 'entity_id')) || null,
    summary: str(col(row, 'summary')),
    before: json<Record<string, unknown> | null>(col(row, 'before_data'), null),
    after: json<Record<string, unknown> | null>(col(row, 'after_data'), null),
    sourceData: json<Record<string, unknown> | null>(col(row, 'source_data'), null),
    createdAt: str(col(row, 'created_on')) || new Date().toISOString(),
  };
}

export async function listAudit(campaignId: string): Promise<AuditEntry[]> {
  const rows = await fetchList(sicwoClient, '/audit-log', { q: { campaign_id: campaignId } });
  return rows.map(mapAudit).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * Append an audit entry. Every state change, AI draft, approval, rejection and
 * escalation should call this so a campaign is fully reconstructable
 * (brief section 8).
 */
export async function logAudit(data: {
  campaignId: string;
  stageNo?: number | null;
  actor: string;
  actionType: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  sourceData?: Record<string, unknown> | null;
}): Promise<void> {
  try {
    await sicwoClient.post('/audit-log', {
      uuid: genId('aud'),
      campaign_id: data.campaignId,
      stage_no: data.stageNo ?? null,
      actor: data.actor,
      action_type: data.actionType,
      entity_type: data.entityType,
      entity_id: data.entityId ?? null,
      summary: data.summary,
      before_data: JSON.stringify(data.before ?? null),
      after_data: JSON.stringify(data.after ?? null),
      source_data: JSON.stringify(data.sourceData ?? null),
    });
  } catch {
    // Audit logging must never break the primary action; swallow transport
    // errors (the endpoint may not be deployed in a given environment yet).
  }
}
