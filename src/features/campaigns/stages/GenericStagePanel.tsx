import type { Approval, Campaign, CampaignStage } from '@/api/types';
import { getStageDef } from '@/lib/stages';
import { StageWorkspace } from './StageWorkspace';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Sparkles } from 'lucide-react';

/**
 * Fallback panel for stages 3–12. The engine (inputs checklist, missing-info,
 * gate routing, approvals, audit) is fully functional here; the stage-specific
 * forms and AI assists ship in Phases 2–4 (see the plan's phasing + the
 * follow-on tracker in SICWO/docs).
 */
export function GenericStagePanel({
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
  const def = getStageDef(stage.stageNo);
  return (
    <StageWorkspace campaign={campaign} stage={stage} stages={stages} approvals={approvals}>
      <Card className="border-dashed">
        <CardContent className="flex items-start gap-3 p-4">
          <div className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-md bg-brand-100 text-brand-600">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="font-heading text-sm font-semibold text-text-primary">
                Stage-specific tooling
              </h4>
              <Badge variant="muted">Phase 2–4</Badge>
            </div>
            <p className="mt-1 text-sm text-text-secondary">
              The generic stage engine (required inputs, missing-info, gate routing, approvals and
              audit) is live for {def?.name}. Dedicated data forms and AI assists for this stage —{' '}
              {def?.escalationTriggers.length ? 'including its escalation audits — ' : ''}
              are delivered in later phases.
            </p>
          </div>
        </CardContent>
      </Card>
    </StageWorkspace>
  );
}
