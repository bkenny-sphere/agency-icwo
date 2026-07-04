import type { FileRef } from '../types';
import { getAccessToken, getPlatformAccount } from '../runtime';
import { ordsBases } from './config';
import { col, fetchList, genId, sicwoClient, str, bool, type OrdsRow } from './http';

/**
 * File upload + vectorization pipeline (reused cephisso FILES endpoints):
 *   1. POST   /v1/files                    -> register, returns { id }
 *   2. PUT    /v1/files/{id}/contents       -> upload raw bytes
 *   3. PUT    /v1/files/{id}/vectorize       -> chunk + embed for RAG
 * The resulting file is linked to a SICWO entity via SICWO_ENTITY_FILES so it
 * can be reassembled as RAG context for AI audits.
 */

const IMAGE_MIME = /^image\//;

async function authHeaders(extra: Record<string, string> = {}): Promise<Record<string, string>> {
  const token = await getAccessToken();
  const headers: Record<string, string> = { ...extra };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const tenant = getPlatformAccount();
  if (tenant) headers['X-Platform-Accounts-Id'] = tenant;
  return headers;
}

export interface UploadResult {
  fileId: string;
  vectorized: boolean;
}

export interface UploadOptions {
  onProgress?: (phase: 'registering' | 'uploading' | 'vectorizing' | 'done') => void;
  /** Skip vectorization (e.g. for pure image assets). Defaults to auto by mime. */
  vectorize?: boolean;
}

export async function uploadFile(file: File, opts: UploadOptions = {}): Promise<UploadResult> {
  const base = ordsBases.crbnElements;
  const tenant = getPlatformAccount();

  opts.onProgress?.('registering');
  const registerRes = await fetch(`${base}/files`, {
    method: 'POST',
    headers: await authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      filename: file.name,
      cephisso_platform_accounts_id: tenant ? Number(tenant) : undefined,
    }),
  });
  if (!registerRes.ok) {
    throw { status: registerRes.status, message: 'Failed to register file', code: 'UPLOAD_ERROR' };
  }
  const fileId = String((await registerRes.json()).id);

  opts.onProgress?.('uploading');
  const bytes = await file.arrayBuffer();
  const uploadRes = await fetch(`${base}/files/${fileId}/contents`, {
    method: 'PUT',
    headers: await authHeaders({ 'Content-Type': 'application/octet-stream' }),
    body: bytes,
  });
  if (!uploadRes.ok) {
    throw { status: uploadRes.status, message: 'Failed to upload contents', code: 'UPLOAD_ERROR' };
  }

  const shouldVectorize = opts.vectorize ?? !IMAGE_MIME.test(file.type);
  let vectorized = false;
  if (shouldVectorize) {
    opts.onProgress?.('vectorizing');
    const vecRes = await fetch(`${base}/files/${fileId}/vectorize`, {
      method: 'PUT',
      headers: await authHeaders(),
    });
    vectorized = vecRes.ok;
  }

  opts.onProgress?.('done');
  return { fileId, vectorized };
}

// ---- SICWO_ENTITY_FILES linkage -----------------------------------

function mapEntityFile(row: OrdsRow): FileRef {
  return {
    id: str(col(row, 'files_id')),
    filename: str(col(row, 'filename')),
    role: (str(col(row, 'file_role')) || 'input') as 'input' | 'output',
    entityType: str(col(row, 'entity_type')),
    entityId: str(col(row, 'entity_id')),
    vectorized: bool(col(row, 'vectorized')),
    createdAt: str(col(row, 'created_on')),
  };
}

export async function linkFile(data: {
  campaignId: string;
  entityType: string;
  entityId: string;
  fileId: string;
  filename: string;
  role?: 'input' | 'output';
  vectorized?: boolean;
}): Promise<FileRef> {
  const uuid = genId('ef');
  const created = await sicwoClient.post<OrdsRow>('/entity-files', {
    uuid,
    campaign_id: data.campaignId,
    entity_type: data.entityType,
    entity_id: data.entityId,
    files_id: data.fileId,
    filename: data.filename,
    file_role: data.role ?? 'input',
    vectorized: data.vectorized ? 1 : 0,
  });
  return mapEntityFile(created ?? { files_id: data.fileId, filename: data.filename });
}

export async function listEntityFiles(
  entityType: string,
  entityId: string,
): Promise<FileRef[]> {
  const rows = await fetchList(sicwoClient, '/entity-files', {
    q: { entity_type: entityType, entity_id: entityId },
  });
  return rows.map(mapEntityFile);
}

export async function listCampaignFiles(campaignId: string): Promise<FileRef[]> {
  const rows = await fetchList(sicwoClient, '/entity-files', { q: { campaign_id: campaignId } });
  return rows.map(mapEntityFile);
}
