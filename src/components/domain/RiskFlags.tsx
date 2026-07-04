import { AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { RiskFlag, RiskSeverity } from '@/api/types';

const SEVERITY_STYLES: Record<RiskSeverity, string> = {
  low: 'border-tier-low/40 bg-tier-low/10 text-success-700',
  medium: 'border-tier-medium/40 bg-tier-medium/10 text-warning-800',
  high: 'border-tier-high/40 bg-tier-high/10 text-ember-700',
  critical: 'border-tier-critical/40 bg-tier-critical/10 text-danger-700',
};

export function RiskFlags({ flags }: { flags: RiskFlag[] }) {
  if (!flags || flags.length === 0) {
    return <p className="text-sm text-text-tertiary">No risk flags.</p>;
  }
  return (
    <ul className="flex flex-col gap-2">
      {flags.map((f, i) => (
        <li
          key={i}
          className={cn(
            'flex items-start gap-2 rounded-md border px-3 py-2 text-sm',
            SEVERITY_STYLES[f.severity] ?? SEVERITY_STYLES.medium,
          )}
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <span className="font-medium capitalize">{f.category}</span>
            <span className="mx-1 opacity-60">·</span>
            <span className="uppercase text-xs font-semibold">{f.severity}</span>
            <p className="text-text-secondary">{f.detail}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
