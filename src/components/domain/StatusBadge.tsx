import { Badge } from '@/components/ui/badge';
import { STAGE_STATUS_LABELS, type StageStatus } from '@/api/types';

const STATUS_VARIANT: Record<StageStatus, React.ComponentProps<typeof Badge>['variant']> = {
  not_started: 'muted',
  in_progress: 'default',
  blocked: 'danger',
  ready_for_review: 'warning',
  approved: 'success',
  complete: 'success',
};

export function StageStatusBadge({ status }: { status: StageStatus }) {
  return <Badge variant={STATUS_VARIANT[status]}>{STAGE_STATUS_LABELS[status]}</Badge>;
}
