import type { CampaignCreator, CreatorLinkStatus, Creator, PaymentStatus, RiskFlag } from '../types';
import { col, fetchList, genId, getOne, json, num, sicwoClient, str, type OrdsRow } from './http';

export function mapCreator(row: OrdsRow): Creator {
  return {
    id: str(col(row, 'uuid') ?? col(row, 'id')),
    handle: str(col(row, 'handle')),
    platforms: json<string[]>(col(row, 'platforms'), []),
    agencyContact: str(col(row, 'agency_contact')),
    legalPayeeRef: str(col(row, 'legal_payee_ref')),
    unionStatus: str(col(row, 'union_status')),
    category: str(col(row, 'category')),
    audienceMetrics: json<Record<string, unknown>>(col(row, 'audience_metrics'), {}),
    eligibilityFlags: json<string[]>(col(row, 'eligibility_flags'), []),
    priorHistory: str(col(row, 'prior_history')),
    createdAt: str(col(row, 'created_on')) || new Date().toISOString(),
  };
}

export function mapCampaignCreator(row: OrdsRow): CampaignCreator {
  return {
    id: str(col(row, 'uuid') ?? col(row, 'id')),
    campaignId: str(col(row, 'campaign_id')),
    creatorId: str(col(row, 'creator_id')),
    status: (str(col(row, 'status')) || 'prospect') as CreatorLinkStatus,
    rate: num(col(row, 'rate')),
    fitScore: num(col(row, 'fit_score')),
    riskFlags: json<RiskFlag[]>(col(row, 'risk_flags'), []),
    outreachStatus: str(col(row, 'outreach_status')),
    contractStatus: str(col(row, 'contract_status')),
    contentStatus: str(col(row, 'content_status')),
    analyticsStatus: str(col(row, 'analytics_status')),
    paymentStatus: (str(col(row, 'payment_status')) || 'not_started') as PaymentStatus,
    createdAt: str(col(row, 'created_on')) || new Date().toISOString(),
    updatedAt: str(col(row, 'last_updated_on')) || new Date().toISOString(),
  };
}

export async function listCreators(): Promise<Creator[]> {
  const rows = await fetchList(sicwoClient, '/creators');
  return rows.map(mapCreator);
}

export async function getCreator(id: string): Promise<Creator | undefined> {
  const row = await getOne(sicwoClient, '/creators', id);
  return row ? mapCreator(row) : undefined;
}

export async function createCreator(data: Partial<Creator> & { handle: string }): Promise<Creator> {
  const uuid = genId('crt');
  const created = await sicwoClient.post<OrdsRow>('/creators', {
    uuid,
    handle: data.handle,
    platforms: JSON.stringify(data.platforms ?? []),
    agency_contact: data.agencyContact ?? '',
    legal_payee_ref: data.legalPayeeRef ?? '',
    union_status: data.unionStatus ?? '',
    category: data.category ?? '',
    audience_metrics: JSON.stringify(data.audienceMetrics ?? {}),
    eligibility_flags: JSON.stringify(data.eligibilityFlags ?? []),
    prior_history: data.priorHistory ?? '',
  });
  return mapCreator(created ?? { uuid, handle: data.handle });
}

/** Creator-participation rows for a campaign, joined to their creator record. */
export async function listCampaignCreators(campaignId: string): Promise<CampaignCreator[]> {
  const [links, creators] = await Promise.all([
    fetchList(sicwoClient, '/campaign-creators', { q: { campaign_id: campaignId } }),
    listCreators().catch(() => [] as Creator[]),
  ]);
  const byId = new Map(creators.map((c) => [c.id, c]));
  return links.map(mapCampaignCreator).map((cc) => ({ ...cc, creator: byId.get(cc.creatorId) }));
}

export async function addCampaignCreator(data: {
  campaignId: string;
  creatorId: string;
  status?: CreatorLinkStatus;
  rate?: number | null;
  fitScore?: number | null;
  riskFlags?: RiskFlag[];
}): Promise<CampaignCreator> {
  const uuid = genId('cc');
  const created = await sicwoClient.post<OrdsRow>('/campaign-creators', {
    uuid,
    campaign_id: data.campaignId,
    creator_id: data.creatorId,
    status: data.status ?? 'prospect',
    rate: data.rate ?? null,
    fit_score: data.fitScore ?? null,
    risk_flags: JSON.stringify(data.riskFlags ?? []),
    payment_status: 'not_started',
  });
  return mapCampaignCreator(created ?? { uuid });
}

export async function updateCampaignCreator(
  id: string,
  data: Partial<CampaignCreator>,
): Promise<CampaignCreator> {
  const body: OrdsRow = {};
  if (data.status !== undefined) body.status = data.status;
  if (data.rate !== undefined) body.rate = data.rate;
  if (data.fitScore !== undefined) body.fit_score = data.fitScore;
  if (data.riskFlags !== undefined) body.risk_flags = JSON.stringify(data.riskFlags);
  if (data.outreachStatus !== undefined) body.outreach_status = data.outreachStatus;
  if (data.contractStatus !== undefined) body.contract_status = data.contractStatus;
  if (data.contentStatus !== undefined) body.content_status = data.contentStatus;
  if (data.analyticsStatus !== undefined) body.analytics_status = data.analyticsStatus;
  if (data.paymentStatus !== undefined) body.payment_status = data.paymentStatus;
  const updated = await sicwoClient.patch<OrdsRow>(`/campaign-creators/${id}`, body);
  return mapCampaignCreator(updated ?? { uuid: id });
}
