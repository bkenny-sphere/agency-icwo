import { useState } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { Users, Plus } from 'lucide-react';
import { ords } from '@/api/ords';
import { queryKeys } from '@/api/queries';
import { PageHeader, EmptyState } from '@/components/domain';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { toast } from '@/components/ui/toast';
import { usePermission } from '@/lib/permissions';

export default function CreatorsPage() {
  const { data: creators, isLoading } = useQuery({
    queryKey: queryKeys.creators,
    queryFn: () => ords.listCreators(),
  });
  const canManage = usePermission('creator:manage');

  return (
    <div>
      <PageHeader
        title="Creators"
        description="Master roster of content creators across campaigns."
        actions={canManage ? <AddCreatorDialog /> : undefined}
      />

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      ) : !creators || creators.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No creators yet"
          description="Add creators to your roster, then attach them to campaigns during sourcing."
          action={canManage ? <AddCreatorDialog /> : undefined}
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {creators.map((c) => (
            <Card key={c.id}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="truncate font-heading text-base font-semibold text-text-primary">
                    {c.handle}
                  </h3>
                  {c.category && <Badge variant="secondary">{c.category}</Badge>}
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {c.platforms.map((p) => (
                    <Badge key={p} variant="outline">
                      {p}
                    </Badge>
                  ))}
                </div>
                {c.agencyContact && (
                  <p className="mt-2 text-xs text-text-tertiary">Agent: {c.agencyContact}</p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function AddCreatorDialog() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [handle, setHandle] = useState('');
  const [category, setCategory] = useState('');
  const [platforms, setPlatforms] = useState('');
  const [agencyContact, setAgencyContact] = useState('');

  const create = useMutation({
    mutationFn: () =>
      ords.createCreator({
        handle: handle.trim(),
        category,
        agencyContact,
        platforms: platforms
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.creators });
      toast.success('Creator added');
      setOpen(false);
      setHandle('');
      setCategory('');
      setPlatforms('');
      setAgencyContact('');
    },
    onError: () => toast.error('Failed to add creator'),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="h-4 w-4" /> Add creator
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add creator</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="handle">Handle *</Label>
            <Input id="handle" value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="@creator" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="platforms">Platforms (comma-separated)</Label>
            <Input
              id="platforms"
              value={platforms}
              onChange={(e) => setPlatforms(e.target.value)}
              placeholder="Instagram, TikTok"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="category">Category</Label>
              <Input id="category" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Fitness" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="agent">Agency contact</Label>
              <Input id="agent" value={agencyContact} onChange={(e) => setAgencyContact(e.target.value)} />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button onClick={() => create.mutate()} disabled={!handle.trim() || create.isPending}>
            Add
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
