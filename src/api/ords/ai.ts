import type { AiAnalysis, AiAnalysisStatus, AiAnalysisType, RiskFlag } from '../types';
import {
  col,
  fetchList,
  genId,
  getOne,
  json,
  num,
  sicwoClient,
  sicwoFnClient,
  str,
  type OrdsRow,
} from './http';

export function mapAnalysis(row: OrdsRow): AiAnalysis {
  return {
    id: str(col(row, 'id') ?? col(row, 'uuid')),
    campaignId: str(col(row, 'campaign_id')),
    stageNo: num(col(row, 'stage_no')),
    analysisType: (str(col(row, 'analysis_type')) || 'campaign_summary') as AiAnalysisType,
    inputCriteria: str(col(row, 'input_criteria')),
    sourceRefs: json<string[]>(col(row, 'source_refs'), []),
    result: str(col(row, 'result')),
    resultData: json<Record<string, unknown> | null>(col(row, 'result_data'), null),
    riskScore: num(col(row, 'risk_score')),
    flags: json<RiskFlag[]>(col(row, 'flags'), []),
    status: (str(col(row, 'status')) || 'draft') as AiAnalysisStatus,
    createdBy: str(col(row, 'created_by')),
    createdAt: str(col(row, 'created_on')) || new Date().toISOString(),
  };
}

export interface RunAnalysisInput {
  campaignId: string;
  stageNo?: number | null;
  analysisType: AiAnalysisType;
  /** The audit/drafting criteria (system-prompt-ish instructions). */
  inputCriteria: string;
  /** UUIDs of SICWO files (SOW, submissions) whose vectors provide RAG context. */
  sourceRefs?: string[];
  /** Structured campaign/stage/creator data folded into the prompt. */
  contextData?: Record<string, unknown>;
}

/**
 * Run an AI Draft or AI Audit (RAG). The backend handler assembles the prompt
 * (criteria + contextData + vectorized source files), invokes CALL_LLM_MODEL /
 * COMPARE_FILES / GET_EMBEDDINGS as appropriate for the analysis type, and
 * persists the result to SICWO_AI_ANALYSES with status='draft'. A human must
 * accept/reject the output before it is treated as authoritative.
 */
export async function runAnalysis(input: RunAnalysisInput): Promise<AiAnalysis> {
  const uuid = genId('aia');
  const created = await sicwoFnClient.post<OrdsRow>('/ai/analyze', {
    uuid,
    campaign_id: input.campaignId,
    stage_no: input.stageNo ?? null,
    analysis_type: input.analysisType,
    input_criteria: input.inputCriteria,
    source_refs: JSON.stringify(input.sourceRefs ?? []),
    context_data: JSON.stringify(input.contextData ?? {}),
  });
  return mapAnalysis(created ?? { uuid, analysis_type: input.analysisType });
}

export async function listAnalyses(
  campaignId: string,
  stageNo?: number | null,
): Promise<AiAnalysis[]> {
  const q: Record<string, unknown> = { campaign_id: campaignId };
  if (stageNo != null) q.stage_no = stageNo;
  const rows = await fetchList(sicwoClient, '/ai-analyses', { q });
  return rows.map(mapAnalysis).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getAnalysis(id: string): Promise<AiAnalysis> {
  const row = await getOne(sicwoClient, '/ai-analyses', id);
  if (!row) throw { status: 404, message: 'Analysis not found', code: 'NOT_FOUND' };
  return mapAnalysis(row);
}

export async function setAnalysisStatus(
  id: string,
  status: AiAnalysisStatus,
): Promise<AiAnalysis> {
  const updated = await sicwoClient.patch<OrdsRow>(`/ai-analyses/${id}`, { status });
  return mapAnalysis(updated ?? { uuid: id, status });
}
