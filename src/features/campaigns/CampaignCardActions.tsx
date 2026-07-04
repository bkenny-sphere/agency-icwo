import { useState } from 'react';
import { Archive, ArchiveRestore, MoreVertical, Trash2 } from 'lucide-react';
import type { Campaign } from '@/api/types';
import { useArchiveCampaign, useDeleteCampaign, useRestoreCampaign } from '@/api/queries';
import { useAuth } from '@/lib/auth';
import { usePermission } from '@/lib/permissions';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { toast } from '@/components/ui/toast';

/**
 * Per-campaign overflow menu: archive (soft, recoverable), restore, and — for
 * admins — permanent delete. Rendered as an overlay outside the card's Link so
 * interacting with it never triggers navigation.
 */
export function CampaignCardActions({ campaign }: { campaign: Campaign }) {
  const { user } = useAuth();
  const canEdit = usePermission('campaign:edit');
  const canDelete = usePermission('campaign:delete');
  const archive = useArchiveCampaign();
  const restore = useRestoreCampaign();
  const remove = useDeleteCampaign();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const isArchived = campaign.status === 'archived';
  const actor = user?.id ?? 'unknown';

  if (!canEdit && !canDelete) return null;

  async function doArchive() {
    try {
      await archive.mutateAsync({ campaign, actor });
      toast.success('Campaign archived');
    } catch {
      toast.error('Failed to archive campaign');
    }
  }

  async function doRestore() {
    try {
      await restore.mutateAsync({ campaign, actor });
      toast.success('Campaign restored');
    } catch {
      toast.error('Failed to restore campaign');
    }
  }

  async function doDelete() {
    try {
      await remove.mutateAsync({ campaign, actor });
      toast.success('Campaign permanently deleted');
      setConfirmOpen(false);
    } catch {
      toast.error('Failed to delete campaign');
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 bg-card/80 text-text-tertiary backdrop-blur hover:text-text-primary"
            aria-label="Campaign actions"
          >
            <MoreVertical className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {canEdit && !isArchived && (
            <DropdownMenuItem onSelect={doArchive}>
              <Archive className="h-4 w-4" /> Archive
            </DropdownMenuItem>
          )}
          {canEdit && isArchived && (
            <DropdownMenuItem onSelect={doRestore}>
              <ArchiveRestore className="h-4 w-4" /> Restore
            </DropdownMenuItem>
          )}
          {canDelete && (
            <DropdownMenuItem
              onSelect={(e) => {
                e.preventDefault();
                setConfirmOpen(true);
              }}
              className="text-destructive focus:text-destructive"
            >
              <Trash2 className="h-4 w-4" /> Delete permanently
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete campaign permanently?</DialogTitle>
            <DialogDescription>
              This permanently removes “{campaign.client}” and its stages, tasks, approvals, and
              creator links. This can’t be undone — to keep the record, archive it instead.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={doDelete} disabled={remove.isPending}>
              Delete permanently
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
