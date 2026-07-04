import type { CampaignTask, TaskStatus } from '../types';
import { bool, col, fetchList, genId, numFlag, num, sicwoClient, str, type OrdsRow } from './http';

export function mapTask(row: OrdsRow): CampaignTask {
  return {
    id: str(col(row, 'id') ?? col(row, 'uuid')),
    campaignId: str(col(row, 'campaign_id')),
    stageNo: num(col(row, 'stage_no')),
    title: str(col(row, 'title')),
    ownerUserId: str(col(row, 'owner_user_id')) || null,
    dueDate: str(col(row, 'due_date')) || null,
    status: (str(col(row, 'status')) || 'open') as TaskStatus,
    blocker: str(col(row, 'blocker')),
    nextAction: str(col(row, 'next_action')),
    approvalRequired: bool(col(row, 'approval_required')),
    createdAt: str(col(row, 'created_on')) || new Date().toISOString(),
    updatedAt: str(col(row, 'last_updated_on')) || new Date().toISOString(),
  };
}

export async function listTasks(campaignId: string): Promise<CampaignTask[]> {
  const rows = await fetchList(sicwoClient, '/tasks', { q: { campaign_id: campaignId } });
  return rows.map(mapTask).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function createTask(data: {
  campaignId: string;
  stageNo?: number | null;
  title: string;
  ownerUserId?: string | null;
  dueDate?: string | null;
  blocker?: string;
  nextAction?: string;
  approvalRequired?: boolean;
}): Promise<CampaignTask> {
  const uuid = genId('tsk');
  const created = await sicwoClient.post<OrdsRow>('/tasks', {
    uuid,
    campaign_id: data.campaignId,
    stage_no: data.stageNo ?? null,
    title: data.title,
    owner_user_id: data.ownerUserId ?? null,
    due_date: data.dueDate ?? null,
    status: 'open',
    blocker: data.blocker ?? '',
    next_action: data.nextAction ?? '',
    approval_required: numFlag(data.approvalRequired),
  });
  return mapTask(created ?? { uuid });
}

export async function updateTask(id: string, data: Partial<CampaignTask>): Promise<CampaignTask> {
  const body: OrdsRow = {};
  if (data.title !== undefined) body.title = data.title;
  if (data.ownerUserId !== undefined) body.owner_user_id = data.ownerUserId;
  if (data.dueDate !== undefined) body.due_date = data.dueDate;
  if (data.status !== undefined) body.status = data.status;
  if (data.blocker !== undefined) body.blocker = data.blocker;
  if (data.nextAction !== undefined) body.next_action = data.nextAction;
  if (data.approvalRequired !== undefined) body.approval_required = numFlag(data.approvalRequired);
  const updated = await sicwoClient.patch<OrdsRow>(`/tasks/${id}`, body);
  return mapTask(updated ?? { uuid: id });
}

export async function deleteTask(id: string): Promise<void> {
  await sicwoClient.delete(`/tasks/${id}`);
}
