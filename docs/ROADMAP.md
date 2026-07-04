# SICWO delivery roadmap

Phase 1 (this build) delivered the foundation end-to-end plus Stages 1–2 as the
vertical-slice pattern every later stage follows. This document tracks the
remaining follow-on scope.

## Delivered in Phase 1

- App scaffold (Vite/React/TS/Tailwind v4/Capacitor), Auth0 PKCE, two-layer role
  model (base `admin`/`user` + workflow roles `leadership`/`pm`/`legal`/`finance`).
- Generic workflow engine: stage state machine (`not_started → in_progress →
  blocked → ready_for_review → approved → complete`), required-input +
  required-role gating, approval queue, and `SICWO_AUDIT_LOG` on every mutation.
- Campaign CRUD, dashboard, campaign detail (stage rail + per-stage tabs),
  creators, approvals queue, admin roles.
- File upload → vectorize → link (`SICWO_ENTITY_FILES`) RAG pipeline.
- Reusable **AI Draft** and **AI Audit (RAG)** services (`POST /v1/sicwo/ai/analyze`)
  persisting to `SICWO_AI_ANALYSES`, always human-gated.
- **Stage 1 — Campaign Intake** and **Stage 2 — Internal Kickoff** built fully,
  including their AI assists.
- Deployable golden schema (`db/01`–`db/05`): all `SICWO_*` tables, the seeded
  12-stage template, ORDS AutoREST exposure, the AI module, and privileges/RLS.

All 12 stage definitions are already seeded (`SICWO_STAGE_DEFS`) and render via
`GenericStagePanel`, so campaigns can traverse the full lifecycle today; Phases
2–4 replace each generic panel with purpose-built tooling and stage-specific AI.

## Phase 2 — Sourcing → Contracting (Stages 3–6)

- **Stage 3 Creator Sourcing & Vetting**: longlist/shortlist UI over
  `SICWO_CREATORS` + `SICWO_CAMPAIGN_CREATORS`; **brand-safety AI audit**
  (`brand_safety_audit`) scoring recent content, controversy/conflict checks,
  audience/platform fit → `SICWO_AI_ANALYSES` risk flags; client-gate approval.
- **Stage 4 Creator Outreach**: `SICWO_OUTREACH` tracker; AI outreach drafting +
  personalization; reply/rate/availability capture; human-approved send.
- **Stage 5 Negotiation & Creator Lock**: `SICWO_OFFERS` (locked terms); AI
  counteroffer drafts + **budget-impact audit** (`budget_audit`); leadership gate.
- **Stage 6 Contracting**: `SICWO_CONTRACTS`; contract-request assembly, AI
  **contract-vs-locked-terms audit** (`contract_terms_audit`) + redline summary;
  legal gate; "creator cleared" unlock.

## Phase 3 — Briefing → Go-Live + rules engine (Stages 7–9)

- **Stage 7 Creative Briefing**: `SICWO_CONTENT_ASSETS` brief; AI brief draft
  (client→creator language), disclosure/CTA checklist; client/legal gate.
- **Stage 8 Content Submission & Review**: submission review vs brief; AI
  **disclosure/compliance audit** (`disclosure_audit`); revision loop; go-live
  clearance.
- **Stage 9 Go-Live Coordination**: posting instructions, link verification,
  live-caption/disclosure checks, screenshots, client notification.
- **Cross-cutting rules engine** (`SICWO_RULE_CHECKS`): brand safety/eligibility,
  usage/NIL/whitelisting expiry, disclosure/platform compliance, budget
  guardrails, contract/legal guardrails, data-privacy — run across stages with
  `pass|warn|fail` results surfaced on the campaign and in the approval queue.

## Phase 4 — Analytics → Closeout (Stages 10–12)

- **Stage 10 Analytics Collection**: `SICWO_ANALYTICS` (24h/7d/30d metrics),
  AI metric extraction/normalization + inconsistency flags; verification gate.
- **Stage 11 Client Reporting & Closeout**: AI performance-narrative + wrap
  report drafting; leadership gate; postmortem/renewal notes.
- **Stage 12 Creator Payment & Finance Closeout**: `SICWO_PAYMENTS`; AI
  **invoice-vs-terms match audit** (`invoice_match_audit`); finance/ops
  exception gates; budget-actuals reconciliation; archive.

## Cross-phase hardening (backlog)

- Server-side re-validation of stage completion criteria (defense-in-depth over
  the client-side gate) as an ORDS handler.
- Notifications / due-date reminders for owners and approvers.
- Reporting exports (client-ready PDF/CSV) and case-study generation.
- Optional external integrations (e-sign, platform analytics) — explicitly out of
  scope for v1.
