import type { Approval, Campaign, CampaignStage } from '@/api/types';
import { useEntityFiles } from '@/api/queries';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { FileUploader, AiAssistPanel } from '@/components/domain';
import { StageWorkspace } from './StageWorkspace';

/**
 * Stage 1 — Campaign Intake From Signed Scope.
 * SOW/proposal upload -> term extraction -> scope-vs-proposal compare ->
 * AI campaign summary -> risk/gaps audit (feeds escalation triggers).
 */
export function Stage1Intake({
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
  const { data: sowFiles = [] } = useEntityFiles('campaign_sow', campaign.id);
  const { data: proposalFiles = [] } = useEntityFiles('campaign_proposal', campaign.id);
  const sourceRefs = [...sowFiles, ...proposalFiles].map((f) => f.id);

  const contextData = {
    client: campaign.client,
    objective: campaign.objective,
    budget: campaign.budget,
    platforms: campaign.platforms,
    timeline: campaign.timeline,
    usageTerms: campaign.usageTerms,
    creatorCount: campaign.creatorCount,
    creatorCriteria: campaign.creatorCriteria,
  };

  return (
    <StageWorkspace campaign={campaign} stage={stage} stages={stages} approvals={approvals}>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Signed scope / SOW</CardTitle>
          </CardHeader>
          <CardContent>
            <FileUploader
              campaignId={campaign.id}
              entityType="campaign_sow"
              entityId={campaign.id}
              label="Upload signed SOW / agreement"
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Original proposal</CardTitle>
          </CardHeader>
          <CardContent>
            <FileUploader
              campaignId={campaign.id}
              entityType="campaign_proposal"
              entityId={campaign.id}
              label="Upload the proposal to compare against"
            />
          </CardContent>
        </Card>
      </div>

      <AiAssistPanel
        campaignId={campaign.id}
        stageNo={1}
        analysisType="term_extraction"
        title="Extract key terms"
        description="Pull deliverables, usage/exclusivity, timeline, budget and payment terms from the SOW."
        mode="draft"
        sourceRefs={sourceRefs}
        contextData={contextData}
        criteria="Extract and list the key contractual terms from the signed scope: deliverables, platforms, creator count/criteria, usage & exclusivity terms, timeline/go-live, budget, payment/deposit terms, reporting requirements, and any compliance/legal restrictions. Present as a structured list."
      />

      <AiAssistPanel
        campaignId={campaign.id}
        stageNo={1}
        analysisType="scope_compare"
        title="Scope vs. proposal comparison"
        description="Compare the signed scope against the original proposal to surface deltas."
        mode="audit"
        sourceRefs={sourceRefs}
        contextData={contextData}
        criteria="Compare the signed scope/SOW against the original proposal. Identify additions, removals, and changed terms (deliverables, fees, usage rights, exclusivity, timeline). Flag any material differences that could affect budget, margin, or delivery."
      />

      <AiAssistPanel
        campaignId={campaign.id}
        stageNo={1}
        analysisType="campaign_summary"
        title="Draft campaign summary"
        description="Produce a clean, execution-ready internal campaign summary."
        mode="draft"
        sourceRefs={sourceRefs}
        contextData={contextData}
        criteria="Write a concise internal campaign summary an ops team can execute from: client, objective, platforms, deliverables, creator count/criteria, budget, timeline/go-live, usage & exclusivity, approval contacts, reporting format, and compliance rules."
      />

      <AiAssistPanel
        campaignId={campaign.id}
        stageNo={1}
        analysisType="risk_gaps_audit"
        title="Risk & gaps audit"
        description="RAG audit against Stage 1 escalation triggers."
        mode="audit"
        sourceRefs={sourceRefs}
        contextData={contextData}
        criteria="Audit the intake for escalation triggers: missing or contradictory scope terms; unclear usage or exclusivity; unclear deposit/payment terms; unworkable timeline; budget or margin risk. For each issue return a risk flag with category, severity (low/medium/high/critical), and a short detail. If nothing is found, say so."
      />
    </StageWorkspace>
  );
}
