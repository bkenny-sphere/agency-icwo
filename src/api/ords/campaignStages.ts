import type { CampaignStage, StageStatus } from '../types';
import { col, fetchList, genId, json, num, sicwoClient, str, type OrdsRow } from './http';
import { STAGE_DEFS } from '@/lib/stages';

export function mapStage(row: OrdsRow): CampaignStage {
  return {
    id: str(col(row, 'id') ?? col(row, 'uuid')),
    campaignId: str(col(row, 'campaign_id')),
    stageNo: num(col(row, 'stage_no'), 1) ?? 1,
    status: (str(col(row, 'status')) || 'not_started') as StageStatus,
    dueDate: str(col(row, 'due_date')) || null,
    ownerUserId: str(col(row, 'owner_user_id')) || null,
    missingInfo: json<string[]>(col(row, 'missing_info'), []),
    nextAction: str(col(row, 'next_action')),
    stageData: json<Record<string, unknown>>(col(row, 'stage_data'), {}),
    startedOn: str(col(row, 'started_on')) || null,
    completedOn: str(col(row, 'completed_on')) || null,
    createdAt: str(col(row, 'created_on')) || new Date().toISOString(),
    updatedAt: str(col(row, 'last_updated_on')) || new Date().toISOString(),
  };
}

function toBody(data: Partial<CampaignStage>): OrdsRow {
  const body: OrdsRow = {};
  if (data.status !== undefined) body.status = data.status;
  if (data.dueDate !== undefined) body.due_date = data.dueDate;
  if (data.ownerUserId !== undefined) body.owner_user_id = data.ownerUserId;
  if (data.missingInfo !== undefined) body.missing_info = JSON.stringify(data.missingInfo);
  if (data.nextAction !== undefined) body.next_action = data.nextAction;
  if (data.stageData !== undefined) body.stage_data = JSON.stringify(data.stageData);
  if (data.startedOn !== undefined) body.started_on = data.startedOn;
  if (data.completedOn !== undefined) body.completed_on = data.completedOn;
  return body;
}

export async function listStages(campaignId: string): Promise<CampaignStage[]> {
  const rows = await fetchList(sicwoClient, '/campaign-stages', { q: { campaign_id: campaignId } });
  return rows.map(mapStage).sort((a, b) => a.stageNo - b.stageNo);
}

/**
 * Return the campaign's stage instances, creating any that don't yet exist from
 * the STAGE_DEFS template. Stage 1 starts `in_progress`; the rest `not_started`.
 */
export async function ensureStages(campaignId: string): Promise<CampaignStage[]> {
  const existing = await listStages(campaignId);
  const existingNos = new Set(existing.map((s) => s.stageNo));
  const missing = STAGE_DEFS.filter((d) => !existingNos.has(d.stageNo));

  if (missing.length > 0) {
    await Promise.all(
      missing.map((d) =>
        sicwoClient.post('/campaign-stages', {
          uuid: genId('stg'),
          campaign_id: campaignId,
          stage_no: d.stageNo,
          status: d.stageNo === 1 ? 'in_progress' : 'not_started',
          missing_info: JSON.stringify([]),
          next_action: d.stageNo === 1 ? 'Collect required intake inputs' : '',
          stage_data: JSON.stringify({}),
          started_on: d.stageNo === 1 ? new Date().toISOString() : null,
        }),
      ),
    );
    return listStages(campaignId);
  }
  return existing;
}

export async function updateStage(id: string, data: Partial<CampaignStage>): Promise<CampaignStage> {
  const updated = await sicwoClient.patch<OrdsRow>(`/campaign-stages/${id}`, toBody(data));
  return mapStage(updated ?? { uuid: id, ...toBody(data) });
}
