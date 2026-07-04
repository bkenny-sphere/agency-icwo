import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Pencil, X, RotateCcw, ArrowUpCircle } from 'lucide-react';
import type { Approval, ApprovalDecision, CampaignStage } from '@/api/types';
import { GATE_ROLE_LABELS } from '@/lib/stages';
import { canApproveRole } from '@/lib/permissions';
import { useAuth } from '@/lib/auth';
import { useDecideApproval } from '@/api/queries';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { toast } from '@/components/ui/toast';
import { formatDateTime } from '@/lib/utils';
import { RiskFlags } from './RiskFlags';

/**
 * The human approval surface (brief section 3). Renders every field a reviewer
 * needs to decide quickly: draft output, source data, AI recommendation, risk
 * flags, missing info, required role — plus the decision actions. Client-gated
 * items are recorded by staff-proxy (a client-contact field is captured).
 */
export function ApprovalCard({
  approval,
  stage,
  showCampaignLink = false,
}: {
  approval: Approval;
  stage?: CampaignStage;
  showCampaignLink?: boolean;
}) {
  const { user } = useAuth();
  const decide = useDecideApproval();
  const [notes, setNotes] = useState('');
  const [clientContact, setClientContact] = useState('');

  const decided = approval.decision !== 'pending';
  const canAct = canApproveRole(user, approval.requiredRole) && !decided;
  const isClientGate = approval.requiredRole === 'client';

  async function act(decision: ApprovalDecision) {
    try {
      await decide.mutateAsync({
        approval,
        decision,
        actor: user?.id ?? 'unknown',
        notes,
        clientContact: isClientGate ? clientContact || null : null,
        stage,
      });
      toast.success(`Recorded "${decision.replace('_', ' ')}"`);
    } catch {
      toast.error('Failed to record decision');
    }
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle>{approval.title}</CardTitle>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-text-tertiary">
              <Badge variant="outline">Gate: {GATE_ROLE_LABELS[approval.requiredRole]}</Badge>
              {approval.stageNo != null && <span>Stage {approval.stageNo}</span>}
              <span>· {formatDateTime(approval.createdAt)}</span>
            </div>
          </div>
          {decided ? (
            <Badge variant={decisionVariant(approval.decision)}>
              {approval.decision.replace('_', ' ')}
            </Badge>
          ) : (
            <Badge variant="warning">pending</Badge>
          )}
        </div>
        {showCampaignLink && (
          <Link
            to={`/campaigns/${approval.campaignId}`}
            className="text-xs font-medium text-primary hover:underline"
          >
            View campaign →
          </Link>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {approval.draftOutput && (
          <Section label="Draft output / proposed action">
            <p className="whitespace-pre-wrap text-sm text-text-primary">{approval.draftOutput}</p>
          </Section>
        )}

        {approval.aiRecommendation && (
          <Section label="Agent recommendation">
            <p className="whitespace-pre-wrap text-sm text-text-secondary">
              {approval.aiRecommendation}
            </p>
          </Section>
        )}

        {approval.riskFlags.length > 0 && (
          <Section label="Risk flags">
            <RiskFlags flags={approval.riskFlags} />
          </Section>
        )}

        {approval.missingInfo.length > 0 && (
          <Section label="Missing information">
            <ul className="list-inside list-disc text-sm text-warning-800">
              {approval.missingInfo.map((m, i) => (
                <li key={i}>{m}</li>
              ))}
            </ul>
          </Section>
        )}

        {Object.keys(approval.sourceData ?? {}).length > 0 && (
          <Section label="Source data used">
            <pre className="max-h-40 overflow-auto rounded-md bg-muted p-2 font-mono text-xs text-text-secondary">
              {JSON.stringify(approval.sourceData, null, 2)}
            </pre>
          </Section>
        )}

        {decided && approval.notes && (
          <Section label="Decision notes">
            <p className="text-sm text-text-secondary">{approval.notes}</p>
            {approval.clientContact && (
              <p className="mt-1 text-xs text-text-tertiary">
                Client contact: {approval.clientContact}
              </p>
            )}
          </Section>
        )}

        {canAct && (
          <div className="flex flex-col gap-3 border-t border-border pt-4">
            {isClientGate && (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`cc-${approval.id}`}>Client contact (recorded on their behalf)</Label>
                <Input
                  id={`cc-${approval.id}`}
                  value={clientContact}
                  onChange={(e) => setClientContact(e.target.value)}
                  placeholder="e.g. Jane Doe, Brand Marketing Lead"
                />
              </div>
            )}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`notes-${approval.id}`}>Notes</Label>
              <Textarea
                id={`notes-${approval.id}`}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Context for the decision (logged to the audit trail)"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => act('approve')} disabled={decide.isPending}>
                <Check className="h-4 w-4" /> Approve
              </Button>
              <Button size="sm" variant="outline" onClick={() => act('edit')} disabled={decide.isPending}>
                <Pencil className="h-4 w-4" /> Approve w/ edits
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => act('request_changes')}
                disabled={decide.isPending}
              >
                <RotateCcw className="h-4 w-4" /> Request changes
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => act('escalate')}
                disabled={decide.isPending}
              >
                <ArrowUpCircle className="h-4 w-4" /> Escalate
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => act('reject')}
                disabled={decide.isPending}
              >
                <X className="h-4 w-4" /> Reject
              </Button>
            </div>
          </div>
        )}

        {!canAct && !decided && (
          <p className="border-t border-border pt-3 text-xs text-text-tertiary">
            Awaiting {GATE_ROLE_LABELS[approval.requiredRole]} decision. You don&apos;t hold this
            gate role.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-text-tertiary">
        {label}
      </p>
      {children}
    </div>
  );
}

function decisionVariant(d: ApprovalDecision): React.ComponentProps<typeof Badge>['variant'] {
  switch (d) {
    case 'approve':
    case 'edit':
      return 'success';
    case 'reject':
      return 'danger';
    case 'escalate':
      return 'warning';
    case 'request_changes':
      return 'warning';
    default:
      return 'muted';
  }
}
