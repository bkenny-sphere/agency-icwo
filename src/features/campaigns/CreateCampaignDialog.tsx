import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useCreateCampaign } from '@/api/queries';
import { useAuth } from '@/lib/auth';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/components/ui/toast';

const PLATFORM_OPTIONS = ['Instagram', 'TikTok', 'YouTube', 'X', 'Twitch', 'Facebook', 'LinkedIn'];

export function CreateCampaignDialog() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const create = useCreateCampaign();
  const [open, setOpen] = useState(false);
  const [client, setClient] = useState('');
  const [objective, setObjective] = useState('');
  const [budget, setBudget] = useState('');
  const [platforms, setPlatforms] = useState<string[]>([]);
  const [goLive, setGoLive] = useState('');

  function togglePlatform(p: string) {
    setPlatforms((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  }

  async function submit() {
    if (!client.trim()) {
      toast.error('Client name is required');
      return;
    }
    try {
      const campaign = await create.mutateAsync({
        client: client.trim(),
        objective: objective.trim(),
        budget: budget ? Number(budget) : null,
        platforms,
        timeline: goLive ? { goLiveDate: goLive } : {},
        actor: user?.id ?? 'unknown',
      });
      toast.success('Campaign created — Stage 1 intake is open.');
      setOpen(false);
      navigate(`/campaigns/${campaign.id}`);
    } catch {
      toast.error('Failed to create campaign');
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="h-4 w-4" /> New campaign
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New campaign</DialogTitle>
          <DialogDescription>
            Start from the signed scope. This materializes the 12-stage workflow and opens Stage 1
            (Intake).
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="client">Client *</Label>
            <Input
              id="client"
              value={client}
              onChange={(e) => setClient(e.target.value)}
              placeholder="e.g. Acme Beverages"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="objective">Objective</Label>
            <Textarea
              id="objective"
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              placeholder="What is this campaign trying to achieve?"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="budget">Budget (USD)</Label>
              <Input
                id="budget"
                type="number"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder="50000"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="golive">Target go-live</Label>
              <Input
                id="golive"
                type="date"
                value={goLive}
                onChange={(e) => setGoLive(e.target.value)}
              />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Platforms</Label>
            <div className="flex flex-wrap gap-2">
              {PLATFORM_OPTIONS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => togglePlatform(p)}
                  className={
                    platforms.includes(p)
                      ? 'rounded-full border border-primary bg-primary/10 px-3 py-1 text-xs font-medium text-primary'
                      : 'rounded-full border border-border px-3 py-1 text-xs text-text-secondary hover:border-border-strong'
                  }
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={create.isPending}>
            Create campaign
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
