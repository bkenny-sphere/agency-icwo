import type { CampaignStatus, PaymentStatus } from '@/api/types';

export const CAMPAIGN_STATUS_LABELS: Record<CampaignStatus, string> = {
  intake: 'Intake',
  kickoff: 'Kickoff',
  sourcing: 'Sourcing & Vetting',
  outreach: 'Outreach',
  negotiation: 'Negotiation',
  contracting: 'Contracting',
  briefing: 'Briefing',
  content_review: 'Content Review',
  go_live: 'Go-Live',
  analytics: 'Analytics',
  reporting: 'Reporting',
  payment: 'Payment & Closeout',
  archived: 'Archived',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  not_started: 'Not started',
  pending: 'Pending',
  scheduled: 'Scheduled',
  paid: 'Paid',
  disputed: 'Disputed',
};
