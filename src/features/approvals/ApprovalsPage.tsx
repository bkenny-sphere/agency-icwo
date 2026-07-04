import { useState } from 'react';
import { CheckSquare } from 'lucide-react';
import type { Approval } from '@/api/types';
import { useApprovals, useStages } from '@/api/queries';
import { PageHeader, EmptyState, ApprovalCard } from '@/components/domain';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';

export default function ApprovalsPage() {
  const [pendingOnly, setPendingOnly] = useState(true);
  const { data: approvals, isLoading } = useApprovals(pendingOnly);

  return (
    <div>
      <PageHeader
        title="Approval queue"
        description="Human decision gates across all campaigns. Approve, edit, request changes, escalate, or reject."
        actions={
          <Button variant="outline" size="sm" onClick={() => setPendingOnly((v) => !v)}>
            {pendingOnly ? 'Show all' : 'Show pending only'}
          </Button>
        }
      />

      {isLoading ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-48" />
          ))}
        </div>
      ) : !approvals || approvals.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title={pendingOnly ? 'No approvals pending' : 'No approvals yet'}
          description="When a stage is routed to a human gate, it appears here for review."
        />
      ) : (
        <div className="flex flex-col gap-4">
          {approvals.map((a) => (
            <ApprovalQueueItem key={a.id} approval={a} />
          ))}
        </div>
      )}
    </div>
  );
}

/** Resolves the linked stage (so decisions can advance the stage) then renders. */
function ApprovalQueueItem({ approval }: { approval: Approval }) {
  const { data: stages = [] } = useStages(approval.campaignId);
  const stage = stages.find((s) => s.id === approval.stageId || s.stageNo === approval.stageNo);
  return <ApprovalCard approval={approval} stage={stage} showCampaignLink />;
}
