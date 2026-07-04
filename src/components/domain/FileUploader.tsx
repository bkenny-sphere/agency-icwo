import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { FileText, Loader2, UploadCloud, CheckCircle2 } from 'lucide-react';
import { ords } from '@/api/ords';
import { queryKeys, useEntityFiles } from '@/api/queries';
import { useAuth } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import { cn } from '@/lib/utils';

/**
 * Drag/drop uploader that runs the register -> upload -> vectorize pipeline and
 * links the file to a SICWO entity (SICWO_ENTITY_FILES) so its vectors are
 * available as RAG context for AI audits.
 */
export function FileUploader({
  campaignId,
  entityType,
  entityId,
  role = 'input',
  label = 'Upload document',
  hint = 'PDF, DOCX, or text. Extracted + vectorized for AI review.',
}: {
  campaignId: string;
  entityType: string;
  entityId: string;
  role?: 'input' | 'output';
  label?: string;
  hint?: string;
}) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<string | null>(null);
  const { data: files = [] } = useEntityFiles(entityType, entityId);

  async function handleFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    for (const file of Array.from(fileList)) {
      try {
        const result = await ords.uploadFile(file, {
          onProgress: (p) => setPhase(p),
        });
        await ords.linkFile({
          campaignId,
          entityType,
          entityId,
          fileId: result.fileId,
          filename: file.name,
          role,
          vectorized: result.vectorized,
        });
        await ords.logAudit({
          campaignId,
          actor: user?.id ?? 'unknown',
          actionType: 'file.uploaded',
          entityType,
          entityId,
          summary: `Uploaded "${file.name}"${result.vectorized ? ' (vectorized)' : ''}`,
        });
        toast.success(`Uploaded ${file.name}`);
      } catch {
        toast.error(`Failed to upload ${file.name}`);
      } finally {
        setPhase(null);
      }
    }
    qc.invalidateQueries({ queryKey: queryKeys.entityFiles(entityType, entityId) });
    qc.invalidateQueries({ queryKey: queryKeys.campaignFiles(campaignId) });
  }

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void handleFiles(e.dataTransfer.files);
        }}
        className={cn(
          'flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border-strong bg-surface-secondary px-4 py-6 text-center transition-colors hover:border-brand-400 hover:bg-brand-50',
        )}
      >
        {phase ? (
          <Loader2 className="h-6 w-6 animate-spin text-brand-500" />
        ) : (
          <UploadCloud className="h-6 w-6 text-brand-500" />
        )}
        <span className="text-sm font-medium text-text-primary">
          {phase ? `${phase}…` : label}
        </span>
        <span className="text-xs text-text-tertiary">{hint}</span>
      </button>
      <input
        ref={inputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => void handleFiles(e.target.files)}
      />

      {files.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {files.map((f) => (
            <li
              key={f.id}
              className="flex items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-sm"
            >
              <FileText className="h-4 w-4 text-text-tertiary" />
              <span className="min-w-0 flex-1 truncate">{f.filename}</span>
              {f.vectorized && (
                <span className="flex items-center gap-1 text-xs text-success-600">
                  <CheckCircle2 className="h-3.5 w-3.5" /> vectorized
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export { Button };
