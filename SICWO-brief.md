Ok this is a fun one.
We are going to build a campaign managment tool for our friends who run an Agency called Sulphur. They specialize in creating campaigns with content creators. This process has many steps ranging from procedural, to approvals, to AI agumented content generation and analysis.

Stack wise, we need to make sure a few things are followed as choices. From another project that is working great we must include the basics from this package.json @/Users/papaviking/sites/sphere-global/orgbrain-cle01-plan-management/package.json (VITE, react, tailwindcss, etc etc. and don't forget that we will want capacitor in there as well)

Additionally, we need to follow the auth method (PKCE) configured nearly identially to this environment file @/Users/papaviking/sites/sphere-global/orgbrain-cle01-plan-management/.env 

Finally, as far as data perisistence, we will be using our backend system built on top of Oracle 26ai database system. Our current schema is included in this workspace for reference. @cephisso-deployment/1-Database , so lets utilize what we can from there but also will need to create some Golden tables to use regarding agency-centric ontological tables, but anything you can leverage from existing tables, also very welcome. We have extensive behaviors with regards to interacting with LLMs, eg @cephisso-deployment/1-Database/05-LLM-Call-Function.sql 
We will need a schema to be built as a part of this build to support all of the business logic and persistence required to bring this app together. Feel free to leverage relation tables and the JSON capabilities within the Oracle system for this as it makes sense after you fully understand the scope of the applicaiton

As far as external integrations, for this initial version, there will be NONE. This is entirely a data-form driven step-wise process where the humans will be populating and moving things forward undless explicitly noted.

When deciding on building features, most of these will be hand-entered, but there will be many sections suited for AI assistance, make your best choices here where you think AI could do a proper job. Many of the escalation triggers (defined below) will be really nice to hook into a RAG style audit with an LLM prompt with criteria + actual data for analysis. There will be quite a few of these types of AI augmented analysis intersections as defined.

With regards to file uploads, here the entrypoint into the way we do it on another app (upload -> text extraction -> vecorization), where we can keep track of files in respective tables as they are related but ultimately we store in vector format, and reassemble the vectors as needed for RAG purposes. see uploadFile -> @/Users/papaviking/sites/sphere-global/Orgbrain/orgbrain-app/app/api-functions/uploads.ts 


The purpose as defined from the Sulphur group, this is very high level, we will get more specific later on
"This workflow defines how Sulfur runs creator campaigns after a client is signed, and how an AI campaign-ops agent should support the team. It is designed for operations, development, and human review. The agent should reduce manual work by drafting, organizing, tracking, checking rules, and flagging issues. Humans still approve sensitive, financial, legal, creator-facing, and client-facing decisions."

How the overall workflow should work
-A campaign starts when the signed scope, SOW, or agreement is available and any required deposit is received.
-The campaign is created from a project template and moves through ordered stages.
-Each stage has required inputs, owner, status, due date, missing-information list, next action, approval requirement, and escalation trigger.
-The agent helps complete work inside each stage, but stage movement requires the correct human gate.
-All drafts, approvals, edits, rejections, and external actions are logged.


Application Dyanamics
----
1. Access tiers - we need two types of role based access (which have been wired up in another project's code, eg @/Users/papaviking/sites/sphere-global/orgbrain-cle01-plan-management/src/api/ords/identity.ts)
     A. Access Roles -> User and Admin 
     B. Workflow access rules, as defined:
         Access tier -
                  Leadership / Director: designated campaign leadership | Approves exceptions, material client changes, budget/margin issues, escalations, and payment exceptions.
                  Project Management / General Staff: PM, coordinator, creator outreach lead, analytics lead | Runs day-to-day execution, updates trackers, reviews AI outputs, prepares work for approval.
                  Legal:  legal reviewer + Leadership | Approves agreement language, usage rights, NIL, whitelisting, exclusivity, redlines, regulated claims.
                  Finance: Finance / accounting owner + Leadership | Approves payment readiness, payment scheduling, invoice matching, budget actuals, finance closeout.
                  Client: Client approver or stakeholder | Approves creator list, creative brief, content, reporting, or other client-gated items when required.


2. Stage status model
Status
        Not started: Stage exists but no work has begun.
        In progress: Inputs are being collected and tasks are active.
        Blocked: Work cannot continue due to missing info, approval, document, or external dependency.
        Ready for review: AI or staff completed work and a human gate is needed.
        Approved: Required human gate has approved the stage output.
        Complete: Outputs are stored, audit log is updated, and next stage is unlocked.

Each stage should also include completion criteria and next-stage unlock rules. The app logic should never move a campaign forward just because a task exists. It should move forward only when required fields, documents, approvals, and logs are complete.


3. Human approval queue, for all deciscion gates/trees
The approval queue is the review surface where the humans must take action. Every item should include enough context for a reviewer to decide quickly.
* Campaign, stage, creator if applicable, and owner.
* Draft output or proposed action.
* Source data used by the agent.
* Agent recommendation.
* Risk flags and missing information.
* Required approver role.
* Approve, edit, reject, request changes, or escalate options.
* Timestamp and audit log entry.


4. Project Status'
The system should maintain one status per campaign. 
Campaign state | Campaign ID, client, objective, budget, platforms, timeline, reporting format, approval contacts.status, payment status.
Creator state | Creator, agent, status, rate, fit score, risk flags, outreach status, contract status, content status, analytics status, payment status.
Task state |  Owner, stage, due date, status, blocker, next action, approval requirement.
Terms state | Deliverables, usage, exclusivity, whitelisting, paid media, revision rounds, payment terms.
Approval state | Approver, decision, timestamp, notes, file or draft approved.


5. Canonical data model
Campaign |	Client, objective, platforms, budget, timeline, usage terms, approval contacts, reporting format, compliance rules.
Creator |	Handle, platforms, agency contact, legal/payee reference, union status, category, audience metrics, eligibility flags, prior agency history.
Outreach |	Creator, status, channel, rate ask, availability, last contact, next action, open questions.
Offer / Locked Terms |	Fee, deliverables, usage window, exclusivity, whitelisting, boosting rights, revision rounds, timeline, payment terms.
Contract |	Counterparty entity, status, e-sign ID, signed date, non-standard terms, redline summary.
Content Asset |	Type, brief reference, submission, review status, revision notes, approval, go-live date, live URL, disclosure check.
Analytics |	Post URL, date, 24-hour, 7-day, and 30-day metrics, screenshots, engagement, watch time, clicks if applicable.
Payment |	Payee reference, invoice, amount, deductions, approval status, paid date, banking reference.


6. Cross-cutting rules engine
These checks should run across stages, not live only in one phase.
* Brand safety and eligibility: platform fit, geography, device requirements, audience fit, content activity, conflicts, controversy/news checks, prior reliability.
* Usage rights, NIL, paid media, and whitelisting: term, channel, platform, usage window, amplification rights, expiration warnings.
* Disclosure and platform compliance: required hashtags, paid partnership tools, CTA, link, caption, audio, and platform-specific rules.
* Budget guardrails: committed spend, remaining budget, margin, rate exceptions, overages, payment dependencies.
* Contract and legal guardrails: redlines, exclusivity, indemnity, regulated claims, payment terms, union status.
* Data privacy: banking, tax, contact, enterprise client data, and restricted documents handled through permissioned storage.
* Audit trail: every draft, flag, approval, rejection, external send, payment decision, and state change logged.



7. Brand safety and creator vetting requirements - this will be entered by the humans, audited by AI
* Review recent content, ideally the last 10 to 20 relevant posts/videos where available.
* Search for recent negative press, controversies, lawsuits, public scandals, or brand-risk events.
* Check political, adult, drug, violence, hate, dangerous behavior, or other sensitive content exposure based on client tolerance.
* Check category conflicts, competitor conflicts, prior sponsorship conflicts, exclusivity conflicts, and audience fit.
* Check platform fit, geography, device requirements, production capability, posting activity, responsiveness, and prior Sulfur performance.
* AI should score and flag. Human hand enter it and approves creator fit.

8. Audit trail
* Log all AI-generated drafts, summaries, tracker updates, risk flags, and recommendations.
* Log all human edits, approvals, rejections, escalations, and override decisions.
* Log all external messages sent, who approved them, and what source data was used.
* Log contract status changes, content approvals, go-live approvals, analytics changes, and payment approvals.
* Every campaign should be reconstructable from the audit trail.





Application Workflow - Master campaign workflow by stage
---
1. Campaign Intake From Signed Scope
Objective | Convert signed scope into a clean execution-ready campaign summary.
Primary owner | Ops Director / PM
Access tiers / human gate | PM can assemble intake. Leadership confirms if budget, rights, scope, or timeline are unclear. Legal reviews contract terms. Finance reviews payment and deposit requirements.
Data objects | Campaign, Terms, Approval State, Audit Log
Completion criteria | Summary approved by Ops, missing critical items resolved or logged, and kickoff materials ready.
Next stage unlocks when | Internal Campaign Kickoff

Required inputs
* Signed agreement / SOW
* Approved budget
* Campaign objective
* Platforms and deliverables
* Creator count and criteria
* Usage and exclusivity terms
* Timeline
* Approval contacts
* Reporting requirements
* Payment terms
* Compliance/legal restrictions

Subprocesses
* Upload/connect signed scope and proposal
* Extract key terms
* Compare scope against proposal and known standards
* Create campaign summary
* Identify missing or conflicting terms
* Route to required reviewers
* Unlock internal kickoff once approved

Outputs
* Internal campaign summary
* Risk and gaps list
* Initial stage tracker
* Kickoff prep materials


Explicit escalation triggers
* Missing or contradictory scope terms
* Usage or exclusivity unclear
* Deposit/payment terms unclear
* Timeline appears unworkable
* Budget or margin risk


2. Internal Campaign Kickoff
Objective | Turn approved scope into an execution plan with owners, dates, tools, and approval paths.
Primary owner | Ops Director with PM support
Access tiers / human gate | PM prepares tracker and tasks. Leadership approves timeline, owners, risk items, and escalation plan. Legal/Finance attend if relevant.
Data objects | Campaign, Task State, Approval State, Audit Log
Completion criteria | Owners assigned, tracker active, timeline approved, blockers logged, and campaign ready for sourcing or client kickoff.
Next stage unlocks when | Creator Sourcing and Vetting

Required inputs
* Campaign summary
* Approved budget
* Creator criteria
* Deliverables
* Timeline
* Usage rights
* Approval flow
* Reporting requirements
* Payment terms

Subprocesses
* Create campaign workspace
* Create or update tracker
* Assign owners
* Build timeline backward from go-live
* Identify blockers
* Draft internal agenda
* Draft client agenda
* Confirm operating cadence

Outputs
* Internal kickoff notes
* Campaign tracker
* Timeline
* Owner assignments
* Task list
* Missing-info list
* Client kickoff agenda
* Comms cadence

Explicit escalation triggers
* Go-live date cannot be met
* Owner not assigned
* Client approval process unclear
* Required brief/materials missing
* Legal or finance issue blocks execution


3. Creator Sourcing and Vetting
Objective | Build a qualified creator list that fits campaign goals, client requirements, budget, and brand safety needs.
Primary owner | PM or Creator Sourcing Lead
Access tiers / human gate | PM/general staff builds list and AI scores. Leadership reviews sensitive or high-value creator choices. Client approves if campaign requires it.
Data objects | Creator, Campaign, Approval State, Audit Log
Completion criteria | Shortlist approved by PM and required human/client gate, with known risks logged.
Next stage unlocks when | Creator Outreach

Required inputs
* Target creator profile
* Platform requirements
* Audience requirements
* Budget per creator
* Deliverables
* Usage rights
* Brand safety restrictions
* Geography/device rules
* Category conflicts
* Timeline

Subprocesses
* Generate initial creator pool
* Collect platform/profile data
* Check eligibility
* Run brand safety review
* Check conflicts and prior history
* Estimate rate range
* Score and rank creators
* Draft rationale
* Prepare approval packet
* Route for human/client approval


Outputs
* Creator longlist
* Creator shortlist
* Creator rationale
* Estimated rates
* Brand safety flags
* Backup creators
* Client approval packet

4. Creator Outreach
Objective | Contact approved creators or agents, confirm interest, collect rates, confirm availability, and gather open questions.
Primary owner | PM / Creator Outreach Lead
Access tiers / human gate | PM approves and sends standard outreach. Leadership handles sensitive relationships or strategic creators. Legal/Finance only if terms surface early.
Data objects | Outreach, Creator, Offer Terms, Audit Log
Completion criteria | Creator response status captured, open questions logged, and viable interested creators ready for negotiation.
Next stage unlocks when | Negotiation and Creator Lock


Required inputs
* Approved creator list
* Outreach template
* Campaign overview
* Deliverables
* Timeline
* Usage rights
* Brief summary
* Rate guidance
* Contracting/disclosure requirements

Subprocesses
* Draft outreach
* Personalize message
* Human approves send
* Send outreach
* Monitor replies
* Extract rates and availability
* Update tracker
* Flag questions
* Draft follow-ups
* Route next action

Outputs
* Outreach tracker
* Interest status
* Rate responses
* Availability notes
* Agent contacts
* Open questions
* Backup list updates

Explicit escalation triggers
* Non-standard ask
* Relationship-sensitive response
* Rate outside guidance
* Usage or timeline concern
* Creator requests terms before approval

5. Negotiation and Creator Lock
Objective | Finalize creator participation terms before contracting.
Primary owner | PM / Outreach Lead with Ops oversight
Autonomy level | Level 1: Copilot only
Access tiers / human gate | PM prepares counters and summaries. Leadership approves offers, concessions, rate exceptions, and budget impact. Legal approves rights/terms risk.
Data objects | Offer / Locked Terms, Creator, Payment Estimate, Audit Log
Completion criteria | Final terms approved by required human gate and logged in tracker.
Next stage unlocks when | Contracting


Required inputs
* Creator rate
* Deliverables
* Usage rights
* Paid media/whitelisting needs
* Exclusivity terms
* Timeline
* Revision rounds
* Approval process
* Budget remaining

Subprocesses
* Compare ask to budget and scope
* Draft counteroffer or acceptance
* Calculate budget impact
* Flag non-standard terms
* Human approves offer/counter
* Send approved message
* Capture final terms
* Prepare contract request

Outputs
* Locked creator terms
* Final roster
* Budget tracker update
* Creator confirmation/offer email
* Contract request package

Explicit escalation triggers
* Budget or margin breach
* Paid usage/whitelisting not in scope
* Exclusivity issue
* Creator asks for legal redlines
* Material concession needed

6. Contracting
Objective | Execute creator agreements that match approved terms.
Primary owner | Legal / PM
Access tiers / human gate | PM assembles contract request. Legal owns agreement language. Leadership approves exceptions. Finance reviews payment terms if needed.
Data objects | Contract, Creator, Offer / Locked Terms, Audit Log
Completion criteria | Signed agreement received, required legal fields complete, and creator cleared in tracker.
Next stage unlocks when | Creative Briefing

Required inputs
* Creator platform name/alias
* Legal name or entity
* Creator or agent contact
* Entity type and address
* Fee
* Deliverables
* Usage term
* Exclusivity
* Timeline
* Payment terms
* Union status
* Non-standard terms

Subprocesses
* Assemble contract request
* Check against locked terms
* Flag missing legal info
* Send to legal/e-sign workflow
* Track signature
* Summarize redlines
* Route redlines to legal
* Mark creator cleared once signed

Outputs
* Contract sent
* Contract signed
* Contract tracker updated
* Creator cleared for briefing/production

Explicit escalation triggers
* Redline touches usage, exclusivity, indemnity,  payment, union status, or deliverables
* Contract missing key info
* Creator wants to start without signature

7. Creative Briefing
Objective | Turn strategy and client requirements into creator-ready instructions.
Primary owner | PM / Creative Lead
Access tiers / human gate | PM drafts and reviews. Legal reviews sensitive claims. Client approves brief if required. Leadership reviews sensitive or high-risk campaigns.
Data objects | Campaign, Content Asset, Approval State, Audit Log
Completion criteria | Brief approved and sent, submission tracker active, creator deadlines confirmed.
Next stage unlocks when | Content Submission and Review

Required inputs
* Approved creative brief or client materials
* Objective
* Required talking points
* Do’s and don’ts
* Platform rules
* Posting instructions
* Disclosure language
* CTA/link/audio requirements
* Submission deadline
* Go-live window

Subprocesses
* Draft creator-facing brief
* Convert client language to creator language
* Add platform-specific checklist
* Add disclosure/CTA rules
* Create FAQ
* Human reviews brief
* Send approved brief
* Log creator questions

Outputs
* Creator-facing brief
* FAQ
* Internal content review sheet
* Submission tracker
* Confirmed deadlines

Explicit escalation triggers
* Required claim needs legal/client approval
* Brief conflicts with signed scope
* Posting rules unclear
* Creator asks question that changes scope


8. Content Submission and Review
Objective | Review creator content against the brief, route approvals, and manage revisions before go-live.
Primary owner | PM / Creative Reviewer
Access tiers / human gate | PM reviews and prepares feedback. Client approves content when required. Legal reviews compliance-sensitive content. Leadership handles sensitive disputes.
Data objects | Content Asset, Approval State, Audit Log
Completion criteria | Content approved by required human/client gates and go-live clearance logged.
Next stage unlocks when | Go-Live Coordination

Required inputs
* Creator submission
* Brief
* Review checklist
* Client approval process
* Revision rules
* Posting deadline

Subprocesses
* Receive content
* Confirm receipt
* Check deliverables and format
* Check required messaging
* Check prohibited items/audio/logos
* Check disclosure/CTA
* Draft revision notes
* Route to client/legal if needed
* Track approvals
* Issue go-live clearance after approval

Outputs
* Submission status
* Receipt confirmation
* Internal/client review notes
* Revision requests
* Final approval
* Go-live clearance

Explicit escalation triggers
* Content posted before approval
* Disclosure missing
* Unlicensed audio
* Prohibited claim or visual
* Client feedback creates scope creep
* Creator disputes revision

9. Go-Live Coordination
Objective | Coordinate publishing, collect links, verify live content, and handle launch issues.
Primary owner | PM / Campaign Lead
Access tiers / human gate | PM clears go-live and monitors live posts. Leadership handles major delays or client-risk issues. Legal involved for disclosure/compliance issues.
Data objects | Content Asset, Campaign, Approval State, Audit Log
Completion criteria | All posts live or exceptions logged, links verified, client update sent, tracker complete.
Next stage unlocks when | Analytics Collection

Required inputs
* Approved content
* Posting instructions
* Go-live window
* Final caption/hashtag/link requirements
* Disclosure requirements
* Live link process

Subprocesses
* Draft reminders
* Confirm creator ready
* Send posting instructions after approval
* Monitor posts
* Collect links
* Check live caption/link/disclosure
* Capture screenshots
* Notify client
* Resolve issues

Outputs
* Posts live
* Live links collected
* Tracker updated
* Screenshots if needed
* Client notified
* Issues escalated

Explicit escalation triggers
* Late post
* Wrong asset/caption/link
* Disclosure missing
* Client needs immediate notification
* Make-good or payment hold may be needed

10. Analytics Collection
Objective | Collect and normalize post performance data for reporting and payment closeout.
Primary owner | PM / Analytics Lead
Access tiers / human gate | Analytics lead verifies final data. PM follows up. Finance sees data if payment depends on analytics.
Data objects | Analytics, Content Asset, Payment Readiness, Audit Log
Completion criteria | Required analytics verified and stored, missing-data exceptions logged, report tables ready.
Next stage unlocks when | Client Reporting and Closeout

Required inputs
* Live links
* Required metrics
* Reporting deadlines
* Platform access if available
* Creator screenshot requirements
* Client reporting format

Subprocesses
* Set analytics windows
* Send reminders
* Ingest forms/screenshots
* Extract metrics
* Normalize by platform
* Flag missing or uncertain data
* Draft performance summary
* Route final numbers for verification

Outputs
* Analytics tracker updated
* Missing analytics list
* Creator follow-ups
* Performance summary
* Reporting-ready tables

Explicit escalation triggers
* Metrics missing past deadline
* Screenshot unclear
* Numbers appear inconsistent
* Creator non-responsive
* Analytics tied to payment but incomplete

11. Client Reporting and Closeout
Objective | Deliver final results, document learnings, and prepare follow-up opportunities.
Primary owner | PM / Analytics Lead with Ops or leadership review
Autonomy level | Level 1: Copilot
Access tiers / human gate | PM drafts. Leadership approves sensitive reports, missed-goal narratives, or renewal strategy. Client receives only approved report.
Data objects | Analytics, Campaign, Content Asset, Approval State, Audit Log
Completion criteria | Client report approved and sent, internal closeout notes stored, renewal/case-study items logged.
Next stage unlocks when | Creator Payment and Finance Closeout or campaign archived, depending on payment status

Required inputs
* Final analytics
* Objective
* Creator list
* Live links
* Content examples
* Timeline notes
* Issues/learnings
* Client reporting format
* Budget actuals if needed

Subprocesses
* Build report table
* Draft narrative
* Identify top performers
* Compare to goals
* Document issues and learnings
* Draft closeout email
* Route for approval
* Send approved report
* Create postmortem

Outputs
* Final wrap report
* Client closeout email
* Internal postmortem
* Case-study draft if applicable
* Renewal/upsell notes

Explicit escalation triggers
* Results miss goals
* Sensitive issue needs careful framing
* Client relationship risk
* Case study request
* Renewal opportunity requires sales/leadership

 12. Creator Payment and Finance Closeout
Objective | Confirm fulfillment, process creator payments, reconcile actuals, and close the campaign financially.
Primary owner | Finance / Ops
Access tiers / human gate | PM confirms fulfillment. Finance approves payment readiness and processes. Ops Director approves exceptions, disputes, partial or accelerated payments. Legal involved for disputes.
Data objects | Payment, Contract, Analytics, Audit Log
Completion criteria | Payments approved or scheduled, actuals reconciled, exceptions logged, campaign financially closed.
Next stage unlocks when | Archive campaign / postmortem complete

Required inputs
* Signed contract
* Invoice
* Tax/payment forms
* Live links
* Analytics if required
* Approved fee
* Payment terms
* Deductions or adjustments

Subprocesses
* Check signed contract
* Match invoice to terms
* Confirm deliverables and analytics
* Check payment docs
* Flag discrepancies
* Prepare payment summary
* Route for approval
* Schedule payment
* Log confirmation
* Reconcile budget actuals

Outputs
* Payment tracker updated
* Payments scheduled
* Payment confirmations
* Final actuals
* Finance closeout
* Client invoice if needed

Explicit escalation triggers
* Invoice does not match terms
* Payment docs missing
* Creator requests early payment
* Dispute raised
* Client payment dependency unresolved
* Sensitive banking issue

