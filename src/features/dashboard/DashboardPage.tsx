import { Link } from 'react-router-dom';
import { Megaphone, CheckSquare, Clock, ArrowRight } from 'lucide-react';
import { useCampaigns, useApprovals } from '@/api/queries';
import { useAuth } from '@/lib/auth';
import { PageHeader } from '@/components/domain';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDate } from '@/lib/utils';
import { GATE_ROLE_LABELS } from '@/lib/stages';
import { CAMPAIGN_STATUS_LABELS } from '@/features/campaigns/campaignStatus';

export default function DashboardPage() {
  const { user } = useAuth();
  const { data: campaigns = [], isLoading } = useCampaigns();
  const { data: pending = [] } = useApprovals(true);

  const active = campaigns.filter((c) => c.status !== 'archived');

  return (
    <div>
      <PageHeader
        title={`Welcome${user?.firstName ? `, ${user.firstName}` : ''}`}
        description="Your campaign operations at a glance."
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <StatCard icon={Megaphone} label="Active campaigns" value={active.length} to="/campaigns" />
        <StatCard
          icon={CheckSquare}
          label="Pending approvals"
          value={pending.length}
          to="/approvals"
        />
        <StatCard
          icon={Clock}
          label="Total campaigns"
          value={campaigns.length}
          to="/campaigns"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Recent campaigns</CardTitle>
            <Link to="/campaigns" className="text-xs font-medium text-primary hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12" />)
            ) : active.length === 0 ? (
              <p className="text-sm text-text-tertiary">No active campaigns.</p>
            ) : (
              active.slice(0, 6).map((c) => (
                <Link
                  key={c.id}
                  to={`/campaigns/${c.id}`}
                  className="flex items-center justify-between rounded-md border border-border px-3 py-2 hover:bg-surface-tertiary"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-text-primary">{c.client}</div>
                    <div className="text-xs text-text-tertiary">
                      Stage {c.currentStageNo} · {CAMPAIGN_STATUS_LABELS[c.status]}
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-text-tertiary" />
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Approvals waiting</CardTitle>
            <Link to="/approvals" className="text-xs font-medium text-primary hover:underline">
              Open queue
            </Link>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {pending.length === 0 ? (
              <p className="text-sm text-text-tertiary">Nothing awaiting a decision.</p>
            ) : (
              pending.slice(0, 6).map((a) => (
                <Link
                  key={a.id}
                  to={`/campaigns/${a.campaignId}`}
                  className="flex items-center justify-between rounded-md border border-border px-3 py-2 hover:bg-surface-tertiary"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-text-primary">{a.title}</div>
                    <div className="text-xs text-text-tertiary">{formatDate(a.createdAt)}</div>
                  </div>
                  <Badge variant="outline">{GATE_ROLE_LABELS[a.requiredRole]}</Badge>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  to,
}: {
  icon: typeof Megaphone;
  label: string;
  value: number;
  to: string;
}) {
  return (
    <Link to={to}>
      <Card className="transition-shadow hover:shadow-md">
        <CardContent className="flex items-center gap-4 p-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-brand-100 text-brand-600">
            <Icon className="h-5 w-5" />
          </div>
          <div>
            <div className="text-2xl font-semibold text-text-primary tabular-nums">{value}</div>
            <div className="text-xs text-text-tertiary">{label}</div>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
