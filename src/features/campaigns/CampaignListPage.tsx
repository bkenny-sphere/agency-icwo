import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Archive, Megaphone } from 'lucide-react';
import { useCampaigns } from '@/api/queries';
import { PageHeader, EmptyState } from '@/components/domain';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Progress } from '@/components/ui/progress';
import { cn, formatCurrency, formatDate } from '@/lib/utils';
import { usePermission } from '@/lib/permissions';
import { CreateCampaignDialog } from './CreateCampaignDialog';
import { CampaignCardActions } from './CampaignCardActions';
import { CAMPAIGN_STATUS_LABELS } from './campaignStatus';

export default function CampaignListPage() {
  const { data: campaigns, isLoading } = useCampaigns();
  const canCreate = usePermission('campaign:create');
  const [showArchived, setShowArchived] = useState(false);

  const { active, archivedCount, visible } = useMemo(() => {
    const all = campaigns ?? [];
    const activeList = all.filter((c) => c.status !== 'archived');
    const archivedList = all.filter((c) => c.status === 'archived');
    return {
      active: activeList,
      archivedCount: archivedList.length,
      visible: showArchived ? [...activeList, ...archivedList] : activeList,
    };
  }, [campaigns, showArchived]);

  const headerActions = (
    <div className="flex items-center gap-2">
      {archivedCount > 0 && (
        <Button variant="outline" size="sm" onClick={() => setShowArchived((s) => !s)}>
          <Archive className="h-4 w-4" />
          {showArchived ? 'Hide archived' : `Show archived (${archivedCount})`}
        </Button>
      )}
      {canCreate && <CreateCampaignDialog />}
    </div>
  );

  return (
    <div>
      <PageHeader
        title="Campaigns"
        description="All creator campaigns and their stage progress."
        actions={headerActions}
      />

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title={active.length === 0 && archivedCount > 0 ? 'No active campaigns' : 'No campaigns yet'}
          description={
            active.length === 0 && archivedCount > 0
              ? 'All campaigns are archived. Use “Show archived” to view or restore them.'
              : 'Create a campaign from a signed scope to open the 12-stage workflow.'
          }
          action={canCreate ? <CreateCampaignDialog /> : undefined}
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((c) => {
            const isArchived = c.status === 'archived';
            return (
              <div key={c.id} className="relative">
                <Link to={`/campaigns/${c.id}`} className="block h-full">
                  <Card
                    className={cn(
                      'h-full transition-shadow hover:shadow-md',
                      isArchived && 'opacity-60',
                    )}
                  >
                    <CardContent className="flex h-full flex-col gap-3 p-4">
                      <div className="min-w-0 pr-8">
                        <h3 className="truncate font-heading text-base font-semibold text-text-primary">
                          {c.client}
                        </h3>
                        <p className="line-clamp-2 text-sm text-text-secondary">
                          {c.objective || '—'}
                        </p>
                      </div>
                      <div className="mt-auto">
                        <div className="mb-1 flex items-center justify-between text-xs text-text-tertiary">
                          <span>Stage {c.currentStageNo} / 12</span>
                          <span>{formatCurrency(c.budget)}</span>
                        </div>
                        <Progress value={(c.currentStageNo / 12) * 100} />
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <Badge variant="secondary">{CAMPAIGN_STATUS_LABELS[c.status]}</Badge>
                          {c.timeline.goLiveDate && (
                            <span className="text-xs text-text-tertiary">
                              Go-live: {formatDate(c.timeline.goLiveDate)}
                            </span>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
                <div className="absolute right-2 top-2">
                  <CampaignCardActions campaign={c} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
