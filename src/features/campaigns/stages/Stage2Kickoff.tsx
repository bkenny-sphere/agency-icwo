import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { Approval, Campaign, CampaignStage, TaskStatus } from '@/api/types';
import { useTasks, useCreateTask, useUpdateTask } from '@/api/queries';
import { ords } from '@/api/ords';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/api/queries';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { AiAssistPanel, UserSelect } from '@/components/domain';
import { StageWorkspace } from './StageWorkspace';
import { toast } from '@/components/ui/toast';

const TASK_STATUS: { value: TaskStatus; label: string }[] = [
  { value: 'open', label: 'Open' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'blocked', label: 'Blocked' },
  { value: 'done', label: 'Done' },
];

/**
 * Stage 2 — Internal Campaign Kickoff.
 * Owners/tracker/timeline/tasks + blockers + internal & client agendas, gated
 * by Leadership approval of timeline/owners/risk.
 */
export function Stage2Kickoff({
  campaign,
  stage,
  stages,
  approvals,
}: {
  campaign: Campaign;
  stage: CampaignStage;
  stages: CampaignStage[];
  approvals: Approval[];
}) {
  const contextData = {
    client: campaign.client,
    objective: campaign.objective,
    platforms: campaign.platforms,
    budget: campaign.budget,
    timeline: campaign.timeline,
    creatorCriteria: campaign.creatorCriteria,
  };

  return (
    <StageWorkspace campaign={campaign} stage={stage} stages={stages} approvals={approvals}>
      <TaskTracker campaign={campaign} />

      <AiAssistPanel
        campaignId={campaign.id}
        stageNo={2}
        analysisType="brief_draft"
        title="Draft internal kickoff agenda"
        description="Turn the approved scope into an internal kickoff agenda."
        mode="draft"
        contextData={contextData}
        criteria="Draft an internal campaign kickoff agenda: objectives, owners & responsibilities, timeline built backward from go-live, key risks/blockers, approval paths, and operating cadence."
      />

      <AiAssistPanel
        campaignId={campaign.id}
        stageNo={2}
        analysisType="brief_draft"
        title="Draft client kickoff agenda"
        description="Client-facing kickoff agenda."
        mode="draft"
        contextData={contextData}
        criteria="Draft a client-facing kickoff agenda: campaign objective recap, deliverables & timeline, creator sourcing approach, approval process and cadence, reporting format, and next steps."
      />

      <AiAssistPanel
        campaignId={campaign.id}
        stageNo={2}
        analysisType="risk_gaps_audit"
        title="Kickoff readiness audit"
        description="RAG audit against Stage 2 escalation triggers."
        mode="audit"
        contextData={contextData}
        criteria="Audit kickoff readiness for escalation triggers: go-live date cannot be met; owner not assigned; client approval process unclear; required brief/materials missing; legal or finance issue blocks execution. Return a risk flag (category, severity, detail) for each issue found."
      />
    </StageWorkspace>
  );
}

function TaskTracker({ campaign }: { campaign: Campaign }) {
  const qc = useQueryClient();
  const { data: tasks = [] } = useTasks(campaign.id);
  const createTask = useCreateTask(campaign.id);
  const updateTask = useUpdateTask(campaign.id);
  const [title, setTitle] = useState('');
  const [owner, setOwner] = useState<string | null>(null);
  const [due, setDue] = useState('');

  async function add() {
    if (!title.trim()) return;
    await createTask.mutateAsync({
      campaignId: campaign.id,
      stageNo: 2,
      title: title.trim(),
      ownerUserId: owner,
      dueDate: due || null,
    });
    setTitle('');
    setOwner(null);
    setDue('');
    toast.success('Task added');
  }

  async function remove(id: string) {
    await ords.deleteTask(id);
    qc.invalidateQueries({ queryKey: queryKeys.tasks(campaign.id) });
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Campaign tracker</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="grid gap-2 sm:grid-cols-[1fr_180px_150px_auto]">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Task / owner assignment" />
          <UserSelect value={owner} onChange={setOwner} placeholder="Owner" />
          <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
          <Button onClick={add} disabled={createTask.isPending}>
            <Plus className="h-4 w-4" /> Add
          </Button>
        </div>

        {tasks.length === 0 ? (
          <p className="text-sm text-text-tertiary">No tasks yet. Assign owners and dates above.</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {tasks.map((t) => (
              <li
                key={t.id}
                className="flex flex-wrap items-center gap-2 rounded-md border border-border px-3 py-2 text-sm"
              >
                <span className="min-w-0 flex-1 truncate">{t.title}</span>
                {t.dueDate && <Badge variant="outline">{t.dueDate}</Badge>}
                <Select
                  value={t.status}
                  onValueChange={(v) => updateTask.mutate({ id: t.id, status: v as TaskStatus })}
                >
                  <SelectTrigger className="h-8 w-36">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TASK_STATUS.map((s) => (
                      <SelectItem key={s.value} value={s.value}>
                        {s.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <button onClick={() => remove(t.id)} className="text-text-tertiary hover:text-danger-500">
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
