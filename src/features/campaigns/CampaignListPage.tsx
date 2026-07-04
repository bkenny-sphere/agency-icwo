import { Link } from 'react-router-dom';
import { Megaphone } from 'lucide-react';
import { useCampaigns } from '@/api/queries';
import { PageHeader, EmptyState } from '@/components/domain';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Progress } from '@/components/ui/progress';
import { formatCurrency, formatDate } from '@/lib/utils';
import { usePermission } from '@/lib/permissions';
import { CreateCampaignDialog } from './CreateCampaignDialog';
import { CAMPAIGN_STATUS_LABELS } from './campaignStatus';

export default function CampaignListPage() {
  const { data: campaigns, isLoading } = useCampaigns();
  const canCreate = usePermission('campaign:create');

  return (
    <div>
      <PageHeader
        title="Campaigns"
        description="All creator campaigns and their stage progress."
        actions={canCreate ? <CreateCampaignDialog /> : undefined}
      />

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      ) : !campaigns || campaigns.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="No campaigns yet"
          description="Create a campaign from a signed scope to open the 12-stage workflow."
          action={canCreate ? <CreateCampaignDialog /> : undefined}
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {campaigns.map((c) => (
            <Link key={c.id} to={`/campaigns/${c.id}`}>
              <Card className="h-full transition-shadow hover:shadow-md">
                <CardContent className="flex h-full flex-col gap-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate font-heading text-base font-semibold text-text-primary">
                        {c.client}
                      </h3>
                      <p className="line-clamp-2 text-sm text-text-secondary">{c.objective || '—'}</p>
                    </div>
                    <Badge variant="secondary">{CAMPAIGN_STATUS_LABELS[c.status]}</Badge>
                  </div>
                  <div className="mt-auto">
                    <div className="mb-1 flex items-center justify-between text-xs text-text-tertiary">
                      <span>Stage {c.currentStageNo} / 12</span>
                      <span>{formatCurrency(c.budget)}</span>
                    </div>
                    <Progress value={(c.currentStageNo / 12) * 100} />
                    {c.timeline.goLiveDate && (
                      <p className="mt-2 text-xs text-text-tertiary">
                        Go-live: {formatDate(c.timeline.goLiveDate)}
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
