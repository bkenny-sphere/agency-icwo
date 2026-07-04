import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Users, FileText } from 'lucide-react';
import {
  useCampaign,
  useStages,
  useCampaignApprovals,
  useAudit,
  useCampaignCreators,
  useCampaignFiles,
} from '@/api/queries';
import { PageHeader, StageRail, AuditTimeline, EmptyState, ApprovalCard } from '@/components/domain';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { formatCurrency, formatDate } from '@/lib/utils';
import { CAMPAIGN_STATUS_LABELS, PAYMENT_STATUS_LABELS } from './campaignStatus';
import { StagePanel } from './stages';

export default function CampaignDetailPage() {
  const { id = '' } = useParams();
  const { data: campaign, isLoading } = useCampaign(id);
  const { data: stages = [] } = useStages(id);
  const { data: approvals = [] } = useCampaignApprovals(id);
  const { data: audit = [] } = useAudit(id);
  const { data: creators = [] } = useCampaignCreators(id);
  const { data: files = [] } = useCampaignFiles(id);

  const [activeStageNo, setActiveStageNo] = useState<number | null>(null);

  useEffect(() => {
    if (campaign && activeStageNo == null) setActiveStageNo(campaign.currentStageNo);
  }, [campaign, activeStageNo]);

  if (isLoading || !campaign) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-24" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  const activeStage = stages.find((s) => s.stageNo === (activeStageNo ?? campaign.currentStageNo));
  const pendingApprovals = approvals.filter((a) => a.decision === 'pending');

  return (
    <div>
      <PageHeader
        breadcrumb={
          <Link to="/campaigns" className="inline-flex items-center gap-1 hover:text-text-secondary">
            <ArrowLeft className="h-3 w-3" /> Campaigns
          </Link>
        }
        title={campaign.client}
        description={campaign.objective}
        actions={
          <div className="flex flex-col items-end gap-1.5">
            <Badge variant="secondary">{CAMPAIGN_STATUS_LABELS[campaign.status]}</Badge>
            <span className="text-xs text-text-tertiary">{formatCurrency(campaign.budget)}</span>
          </div>
        }
      />

      <div className="mb-6 flex items-center gap-3">
        <Progress value={(campaign.currentStageNo / 12) * 100} className="max-w-xs" />
        <span className="text-xs text-text-tertiary">Stage {campaign.currentStageNo} of 12</span>
      </div>

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <div className="lg:sticky lg:top-4 lg:self-start">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Workflow stages</CardTitle>
            </CardHeader>
            <CardContent className="px-2 pb-2">
              <StageRail
                stages={stages}
                activeStageNo={activeStageNo ?? campaign.currentStageNo}
                onSelect={setActiveStageNo}
              />
            </CardContent>
          </Card>
        </div>

        <div className="min-w-0">
          <Tabs defaultValue="stage">
            <TabsList>
              <TabsTrigger value="stage">Stage</TabsTrigger>
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="creators">Creators</TabsTrigger>
              <TabsTrigger value="approvals">
                Approvals{pendingApprovals.length > 0 ? ` (${pendingApprovals.length})` : ''}
              </TabsTrigger>
              <TabsTrigger value="files">Files</TabsTrigger>
              <TabsTrigger value="audit">Audit</TabsTrigger>
            </TabsList>

            <TabsContent value="stage">
              {activeStage ? (
                <StagePanel
                  campaign={campaign}
                  stage={activeStage}
                  stages={stages}
                  approvals={approvals}
                />
              ) : (
                <Skeleton className="h-96" />
              )}
            </TabsContent>

            <TabsContent value="overview">
              <OverviewTab campaign={campaign} />
            </TabsContent>

            <TabsContent value="creators">
              {creators.length === 0 ? (
                <EmptyState
                  icon={Users}
                  title="No creators attached"
                  description="Creators are sourced and vetted in Stage 3, then attached to this campaign."
                />
              ) : (
                <div className="flex flex-col gap-2">
                  {creators.map((cc) => (
                    <Card key={cc.id}>
                      <CardContent className="flex items-center justify-between p-4">
                        <div>
                          <div className="font-medium text-text-primary">
                            {cc.creator?.handle ?? cc.creatorId}
                          </div>
                          <div className="text-xs text-text-tertiary">
                            {cc.rate ? formatCurrency(cc.rate) : 'Rate TBD'} ·{' '}
                            {cc.fitScore != null ? `Fit ${cc.fitScore}` : 'Unscored'}
                          </div>
                        </div>
                        <Badge variant="secondary">{cc.status}</Badge>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="approvals">
              {approvals.length === 0 ? (
                <EmptyState
                  icon={Users}
                  title="No approvals yet"
                  description="When a stage is routed to a human gate, its approval appears here."
                />
              ) : (
                <div className="flex flex-col gap-4">
                  {approvals.map((a) => (
                    <ApprovalCard
                      key={a.id}
                      approval={a}
                      stage={stages.find((s) => s.id === a.stageId || s.stageNo === a.stageNo)}
                    />
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="files">
              {files.length === 0 ? (
                <EmptyState
                  icon={FileText}
                  title="No files uploaded"
                  description="Documents uploaded within stages (SOW, submissions, invoices) are listed here and vectorized for RAG."
                />
              ) : (
                <div className="flex flex-col gap-2">
                  {files.map((f) => (
                    <Card key={`${f.id}-${f.entityType}`}>
                      <CardContent className="flex items-center gap-3 p-3 text-sm">
                        <FileText className="h-4 w-4 text-text-tertiary" />
                        <span className="min-w-0 flex-1 truncate">{f.filename}</span>
                        <Badge variant="outline">{f.entityType}</Badge>
                        {f.vectorized && <Badge variant="success">vectorized</Badge>}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="audit">
              <Card>
                <CardHeader>
                  <CardTitle>Audit trail</CardTitle>
                </CardHeader>
                <CardContent>
                  <AuditTimeline entries={audit} />
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}

function OverviewTab({ campaign }: { campaign: ReturnType<typeof useCampaign>['data'] & object }) {
  const c = campaign;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Campaign</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 text-sm">
          <Field label="Client" value={c.client} />
          <Field label="Objective" value={c.objective || '—'} />
          <Field label="Budget" value={formatCurrency(c.budget)} />
          <Field label="Status" value={CAMPAIGN_STATUS_LABELS[c.status]} />
          <Field label="Payment status" value={PAYMENT_STATUS_LABELS[c.paymentStatus]} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Terms & timeline</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 text-sm">
          <Field label="Platforms" value={c.platforms.join(', ') || '—'} />
          <Field label="Go-live" value={formatDate(c.timeline.goLiveDate)} />
          <Field label="Usage terms" value={c.usageTerms || '—'} />
          <Field label="Creator count" value={c.creatorCount != null ? String(c.creatorCount) : '—'} />
          <Field label="Reporting" value={c.reportingFormat || '—'} />
        </CardContent>
      </Card>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-text-tertiary">{label}</span>
      <span className="text-right font-medium text-text-primary">{value}</span>
    </div>
  );
}
