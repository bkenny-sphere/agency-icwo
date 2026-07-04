import { useState } from 'react';
import { Sparkles, Loader2, ThumbsUp, ThumbsDown, Bot } from 'lucide-react';
import type { AiAnalysisType, RiskFlag } from '@/api/types';
import { useAnalyses, useRunAnalysis, useSetAnalysisStatus } from '@/api/queries';
import { usePermission } from '@/lib/permissions';
import { useAuth } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/components/ui/toast';
import { formatDateTime } from '@/lib/utils';
import { RiskFlags } from './RiskFlags';

/**
 * Reusable AI Draft / AI Audit surface. Runs an analysis over the campaign +
 * (optionally) vectorized source files, then shows the generated output with
 * human accept/reject controls. Nothing the AI produces is authoritative until
 * a human accepts it.
 */
export function AiAssistPanel({
  campaignId,
  stageNo,
  analysisType,
  title,
  description,
  criteria,
  sourceRefs,
  contextData,
  mode = 'draft',
}: {
  campaignId: string;
  stageNo?: number | null;
  analysisType: AiAnalysisType;
  title: string;
  description?: string;
  criteria: string;
  sourceRefs?: string[];
  contextData?: Record<string, unknown>;
  /** 'draft' shows generated text; 'audit' emphasizes risk flags/score. */
  mode?: 'draft' | 'audit';
}) {
  const { user } = useAuth();
  const canRun = usePermission('ai:run');
  const runAnalysis = useRunAnalysis(campaignId);
  const setStatus = useSetAnalysisStatus(campaignId);
  const { data: analyses = [] } = useAnalyses(campaignId, stageNo);
  const [running, setRunning] = useState(false);

  const relevant = analyses.filter((a) => a.analysisType === analysisType);

  async function run() {
    setRunning(true);
    try {
      await runAnalysis.mutateAsync({
        stageNo,
        analysisType,
        inputCriteria: criteria,
        sourceRefs,
        contextData,
        actor: user?.id ?? 'unknown',
      });
      toast.success('AI analysis generated — review below.');
    } catch {
      toast.error('AI analysis failed. The AI endpoint may not be available yet.');
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="rounded-lg border border-brand-200 bg-brand-50/50">
      <div className="flex items-start justify-between gap-3 border-b border-brand-200 px-4 py-3">
        <div className="flex items-start gap-2">
          <div className="mt-0.5 flex h-7 w-7 items-center justify-center rounded-md bg-brand-500 text-white">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-brand-900">{title}</h4>
            {description && <p className="text-xs text-brand-800/80">{description}</p>}
          </div>
        </div>
        <Button size="sm" onClick={run} disabled={!canRun || running}>
          {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bot className="h-4 w-4" />}
          {relevant.length > 0 ? 'Re-run' : 'Run AI'}
        </Button>
      </div>

      <div className="flex flex-col gap-3 px-4 py-3">
        {relevant.length === 0 && (
          <p className="text-sm text-brand-800/70">
            {canRun
              ? 'No AI output yet. Run the analysis to generate a draft you can review, edit, and approve.'
              : 'You do not have permission to run AI analysis.'}
          </p>
        )}
        {relevant.map((a) => (
          <div key={a.id} className="rounded-md border border-border bg-card p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge
                  variant={
                    a.status === 'accepted'
                      ? 'success'
                      : a.status === 'rejected'
                        ? 'danger'
                        : 'warning'
                  }
                >
                  {a.status}
                </Badge>
                {a.riskScore != null && (
                  <span className="text-xs text-text-tertiary">Risk score: {a.riskScore}</span>
                )}
              </div>
              <span className="text-xs text-text-tertiary">{formatDateTime(a.createdAt)}</span>
            </div>

            {mode === 'audit' && a.flags.length > 0 && (
              <div className="mb-2">
                <RiskFlags flags={a.flags as RiskFlag[]} />
              </div>
            )}

            {a.result && (
              <p className="whitespace-pre-wrap text-sm text-text-primary">{a.result}</p>
            )}

            {a.status === 'draft' && (
              <div className="mt-3 flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setStatus.mutate({ id: a.id, status: 'accepted', stageNo })
                  }
                >
                  <ThumbsUp className="h-4 w-4" /> Accept
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    setStatus.mutate({ id: a.id, status: 'rejected', stageNo })
                  }
                >
                  <ThumbsDown className="h-4 w-4" /> Reject
                </Button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
