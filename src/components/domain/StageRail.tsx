import { Check, Circle, Lock, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { CampaignStage } from '@/api/types';
import { STAGE_DEFS } from '@/lib/stages';

/**
 * Vertical stepper of the 12 master stages. Highlights the active stage,
 * shows completion, and lets the user jump to any unlocked stage.
 */
export function StageRail({
  stages,
  activeStageNo,
  onSelect,
}: {
  stages: CampaignStage[];
  activeStageNo: number;
  onSelect: (stageNo: number) => void;
}) {
  const byNo = new Map(stages.map((s) => [s.stageNo, s]));

  return (
    <nav className="flex flex-col gap-0.5">
      {STAGE_DEFS.map((def) => {
        const stage = byNo.get(def.stageNo);
        const status = stage?.status ?? 'not_started';
        const isActive = def.stageNo === activeStageNo;
        const locked = status === 'not_started' && def.stageNo > 1 && !precedingComplete(def.stageNo, byNo);

        return (
          <button
            key={def.stageNo}
            type="button"
            onClick={() => onSelect(def.stageNo)}
            className={cn(
              'flex items-start gap-3 rounded-md px-3 py-2 text-left transition-colors',
              isActive ? 'bg-brand-100 text-brand-900' : 'hover:bg-surface-tertiary',
            )}
          >
            <StageDot status={status} locked={locked} />
            <span className="min-w-0">
              <span className="block text-xs font-semibold text-text-tertiary">
                Stage {def.stageNo}
              </span>
              <span
                className={cn(
                  'block text-sm leading-tight',
                  isActive ? 'font-semibold text-brand-900' : 'text-text-primary',
                )}
              >
                {def.name}
              </span>
            </span>
          </button>
        );
      })}
    </nav>
  );
}

function precedingComplete(stageNo: number, byNo: Map<number, CampaignStage>): boolean {
  const prev = byNo.get(stageNo - 1);
  return prev?.status === 'complete';
}

function StageDot({ status, locked }: { status: CampaignStage['status']; locked: boolean }) {
  const base = 'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full';
  if (status === 'complete' || status === 'approved') {
    return (
      <span className={cn(base, 'bg-success-500 text-white')}>
        <Check className="h-3 w-3" />
      </span>
    );
  }
  if (status === 'blocked') {
    return (
      <span className={cn(base, 'bg-danger-500 text-white')}>
        <AlertCircle className="h-3 w-3" />
      </span>
    );
  }
  if (status === 'ready_for_review') {
    return (
      <span className={cn(base, 'bg-warning-500 text-white')}>
        <Circle className="h-2.5 w-2.5 fill-current" />
      </span>
    );
  }
  if (status === 'in_progress') {
    return (
      <span className={cn(base, 'bg-brand-500 text-white')}>
        <Circle className="h-2.5 w-2.5 fill-current" />
      </span>
    );
  }
  return (
    <span className={cn(base, 'border border-border-strong text-text-tertiary')}>
      {locked ? <Lock className="h-2.5 w-2.5" /> : <Circle className="h-2 w-2" />}
    </span>
  );
}
