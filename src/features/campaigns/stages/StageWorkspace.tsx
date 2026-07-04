import { useMemo, useState, type ReactNode } from 'react';
import { CheckCircle2, Circle, Send, Lock, Plus, X, ArrowRight } from 'lucide-react';
import type { Approval, Campaign, CampaignStage } from '@/api/types';
import { getStageDef, evaluateReadiness, canComplete, GATE_ROLE_LABELS } from '@/lib/stages';
import { useAuth } from '@/lib/auth';
import { usePermission } from '@/lib/permissions';
import {
  useUpdateStageData,
  useSubmitStageForReview,
  useCompleteStage,
} from '@/api/queries';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { toast } from '@/components/ui/toast';
import { cn } from '@/lib/utils';
import { StageStatusBadge, UserSelect, ApprovalCard } from '@/components/domain';

interface StageWorkspaceProps {
  campaign: Campaign;
  stage: CampaignStage;
  stages: CampaignStage[];
  approvals: Approval[];
  /** Stage-specific content (forms, AI panels, uploaders) rendered above the gate. */
  children?: ReactNode;
  /** Optional summary text submitted to the gate as the draft output. */
  buildDraftOutput?: () => string;
}

/**
 * Shared stage shell used by every stage. Enforces the state machine:
 *   - Required-input checklist + missing-info list feed readiness.
 *   - "Route to gate" only enabled when ready; opens an approval for the
 *     stage's gate role.
 *   - "Complete stage" only enabled once approved; unlocks the next stage.
 */
export function StageWorkspace({
  campaign,
  stage,
  stages,
  approvals,
  children,
  buildDraftOutput,
}: StageWorkspaceProps) {
  const def = getStageDef(stage.stageNo);
  const { user } = useAuth();
  const canAdvance = usePermission('stage:advance');
  const updateStage = useUpdateStageData(campaign.id);
  const submit = useSubmitStageForReview(campaign.id);
  const complete = useCompleteStage(campaign.id);

  const providedInputs = (stage.stageData?.providedInputs as string[] | undefined) ?? [];
  const [provided, setProvided] = useState<string[]>(providedInputs);
  const [missingInfo, setMissingInfo] = useState<string[]>(stage.missingInfo ?? []);
  const [missingDraft, setMissingDraft] = useState('');
  const [nextAction, setNextAction] = useState(stage.nextAction ?? '');
  const [owner, setOwner] = useState<string | null>(stage.ownerUserId);
  const [dueDate, setDueDate] = useState<string>(stage.dueDate ?? '');

  const stageApproval = useMemo(
    () => approvals.find((a) => a.stageId === stage.id || (a.stageNo === stage.stageNo && a.decision === 'pending')),
    [approvals, stage.id, stage.stageNo],
  );

  const previewStage: CampaignStage = {
    ...stage,
    stageData: { ...stage.stageData, providedInputs: provided },
    missingInfo,
  };
  const readiness = evaluateReadiness(previewStage);
  const completion = canComplete(stage);

  const locked = stage.status === 'not_started' && stage.stageNo > 1;

  function toggleInput(input: string) {
    setProvided((prev) => (prev.includes(input) ? prev.filter((x) => x !== input) : [...prev, input]));
  }

  async function save() {
    await updateStage.mutateAsync({
      stage,
      stageData: { ...stage.stageData, providedInputs: provided },
      missingInfo,
      nextAction,
      ownerUserId: owner,
      dueDate: dueDate || null,
      status: stage.status === 'not_started' ? 'in_progress' : stage.status,
      actor: user?.id ?? 'unknown',
    });
    toast.success('Stage saved');
  }

  async function routeToGate() {
    if (!readiness.ready) {
      toast.error('Resolve required inputs and missing info before routing to the gate.');
      return;
    }
    await save();
    await submit.mutateAsync({
      stage: previewStage,
      actor: user?.id ?? 'unknown',
      draftOutput: buildDraftOutput?.() ?? `${def?.name} ready for ${GATE_ROLE_LABELS[def?.gateRole ?? 'pm']} approval.`,
      sourceData: { providedInputs: provided, objective: campaign.objective },
    });
    toast.success(`Routed to ${GATE_ROLE_LABELS[def?.gateRole ?? 'pm']} for approval.`);
  }

  async function completeStage() {
    if (!completion.ready) {
      toast.error(completion.reasons.join('; '));
      return;
    }
    await complete.mutateAsync({ stage, stages, actor: user?.id ?? 'unknown' });
    toast.success('Stage completed. Next stage unlocked.');
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-text-tertiary">
                Stage {stage.stageNo}
              </div>
              <CardTitle className="text-lg">{def?.name}</CardTitle>
              <p className="mt-1 max-w-2xl text-sm text-text-secondary">{def?.objective}</p>
            </div>
            <div className="flex flex-col items-end gap-1.5">
              <StageStatusBadge status={stage.status} />
              <Badge variant="outline">Gate: {GATE_ROLE_LABELS[def?.gateRole ?? 'pm']}</Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          {locked && (
            <div className="flex items-center gap-2 rounded-md border border-border bg-surface-secondary px-3 py-2 text-sm text-text-secondary">
              <Lock className="h-4 w-4" /> This stage unlocks when the previous stage completes.
            </div>
          )}

          {/* Required inputs checklist */}
          <div>
            <Label className="mb-2 block">Required inputs</Label>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {def?.requiredInputs.map((input) => {
                const done = provided.includes(input);
                return (
                  <button
                    key={input}
                    type="button"
                    onClick={() => toggleInput(input)}
                    className={cn(
                      'flex items-center gap-2 rounded-md border px-3 py-2 text-left text-sm transition-colors',
                      done
                        ? 'border-success-300 bg-success-50 text-success-800'
                        : 'border-border hover:border-border-strong',
                    )}
                  >
                    {done ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-success-600" />
                    ) : (
                      <Circle className="h-4 w-4 shrink-0 text-text-tertiary" />
                    )}
                    {input}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Missing info list */}
          <div>
            <Label className="mb-2 block">Missing / open items</Label>
            <div className="flex gap-2">
              <Input
                value={missingDraft}
                onChange={(e) => setMissingDraft(e.target.value)}
                placeholder="Log a missing or blocking item…"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && missingDraft.trim()) {
                    setMissingInfo((prev) => [...prev, missingDraft.trim()]);
                    setMissingDraft('');
                  }
                }}
              />
              <Button
                variant="outline"
                size="icon"
                onClick={() => {
                  if (missingDraft.trim()) {
                    setMissingInfo((prev) => [...prev, missingDraft.trim()]);
                    setMissingDraft('');
                  }
                }}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            {missingInfo.length > 0 && (
              <ul className="mt-2 flex flex-col gap-1">
                {missingInfo.map((m, i) => (
                  <li
                    key={i}
                    className="flex items-center justify-between rounded-md bg-warning-50 px-3 py-1.5 text-sm text-warning-800"
                  >
                    {m}
                    <button onClick={() => setMissingInfo((prev) => prev.filter((_, j) => j !== i))}>
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Owner + due + next action */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <Label>Owner</Label>
              <UserSelect value={owner} onChange={setOwner} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="due">Due date</Label>
              <Input id="due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="next">Next action</Label>
              <Input id="next" value={nextAction} onChange={(e) => setNextAction(e.target.value)} />
            </div>
          </div>

          {/* Escalation triggers reference */}
          {def && def.escalationTriggers.length > 0 && (
            <div className="rounded-md border border-border bg-surface-secondary px-3 py-2">
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-text-tertiary">
                Escalation triggers
              </p>
              <ul className="list-inside list-disc text-xs text-text-secondary">
                {def.escalationTriggers.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          )}

          {canAdvance && (
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" onClick={save} disabled={updateStage.isPending}>
                Save
              </Button>
              <Button
                onClick={routeToGate}
                disabled={submit.isPending || !readiness.ready || stage.status === 'complete'}
              >
                <Send className="h-4 w-4" /> Route to {GATE_ROLE_LABELS[def?.gateRole ?? 'pm']}
              </Button>
              {stage.status === 'approved' && (
                <Button variant="secondary" onClick={completeStage} disabled={complete.isPending}>
                  <ArrowRight className="h-4 w-4" /> Complete & unlock next
                </Button>
              )}
            </div>
          )}

          {!readiness.ready && (
            <p className="text-xs text-text-tertiary">
              {readiness.reasons.length} item(s) block routing to the gate.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Stage-specific content (forms, AI assists, uploaders) */}
      {children}

      {/* The human gate for this stage */}
      {stageApproval && (
        <div>
          <Separator className="my-2" />
          <h3 className="mb-2 font-heading text-sm font-semibold text-text-primary">
            Approval gate
          </h3>
          <ApprovalCard approval={stageApproval} stage={stage} />
        </div>
      )}
    </div>
  );
}
