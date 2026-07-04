import { Bot, User as UserIcon } from 'lucide-react';
import { formatDateTime } from '@/lib/utils';
import type { AuditEntry } from '@/api/types';
import { EmptyState } from './EmptyState';
import { History } from 'lucide-react';

export function AuditTimeline({ entries }: { entries: AuditEntry[] }) {
  if (!entries || entries.length === 0) {
    return (
      <EmptyState
        icon={History}
        title="No audit history yet"
        description="Every draft, edit, approval, rejection and state change will appear here."
      />
    );
  }
  return (
    <ol className="relative flex flex-col gap-4 border-l border-border pl-5">
      {entries.map((e) => {
        const isAi = e.actor === 'AI';
        return (
          <li key={e.id} className="relative">
            <span className="absolute -left-[27px] flex h-6 w-6 items-center justify-center rounded-full border border-border bg-card">
              {isAi ? (
                <Bot className="h-3.5 w-3.5 text-brand-600" />
              ) : (
                <UserIcon className="h-3.5 w-3.5 text-text-tertiary" />
              )}
            </span>
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-sm font-medium text-text-primary">{e.summary}</span>
              {e.stageNo != null && (
                <span className="text-xs text-text-tertiary">· Stage {e.stageNo}</span>
              )}
            </div>
            <div className="mt-0.5 flex items-center gap-2 text-xs text-text-tertiary">
              <code className="rounded bg-muted px-1 py-0.5 font-mono">{e.actionType}</code>
              <span>{formatDateTime(e.createdAt)}</span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
