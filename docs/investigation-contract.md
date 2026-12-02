# Investigation contract

This frontend contract describes the implemented Day 3 investigation API and connected UI. The existing borrower workspace investigation summaries remain compatible and separate. Hosted execution still requires backend model configuration and an explicitly enabled synthetic demo.

Each run has exactly two agent slots: repayment and cash_flow. Independent status values allow a completed result to remain visible while the other slot runs or fails. A run-level completion time means both slots have settled; callers must inspect each slot rather than infer success from that timestamp.

Run inputs retain the borrower assessment date and case evidence used for investigation. Record citations identify an evidence collection and record ID within those inputs. Policy citations carry an exact policy ID, version, clause and content hash; source text must be loaded by exact version. The backend must validate citations against evidence actually returned by authorized tools. Neither TypeScript types nor client-supplied IDs authorize access.

Findings distinguish observations, verification requests and inconclusive evidence. An unallocated transfer is a verification request, never a posted repayment. Missing statements identify the statement-period record even when no source document exists. Axis-specific thresholds remain Not configured.

A run can contain at most one cross-agent follow-up. The orchestrator enforces that bound and must ensure source and target are different agents. Follow-up questions refer to the finding that triggered them.

Retry identifies both the failed agent and its attempt ID to reject stale or duplicate retries. The backend must preserve the other agent's outcome, retain prior attempts for audit, and use the original run evidence context. A fresh evidence snapshot requires a new run.

Endpoints are POST /api/cases/:caseId/investigations (server-owned inputs, empty body and UUID Idempotency-Key), GET /api/cases/:caseId/investigations/:runId, and POST /api/cases/:caseId/investigations/:runId/retry (InvestigationRetry body and UUID Idempotency-Key). Each response returns an InvestigationRun. GET /api/cases/:caseId/investigations returns {run}, the latest saved run or null. GET /api/investigations/capabilities returns enabled/configured/syntheticOnly booleans. Polling observes individual agent completion without waiting for the other agent.

Hosted provider: xAI Grok. Model keys stay in backend .env and never enter a browser response. The model identifier records which model actually ran. No finding is complete merely because a fixture or placeholder matches the demo scenario.

The investigation service provides start, latest, status and targeted retry requests plus React Query hooks. Keys include both case and run ID. Status polling continues every two seconds while either agent is queued/running, and requests support cancellation. Mutation retries are disabled; the connected panel retains its supplied UUID request key until the outcome is confirmed. Failed refreshes preserve cached findings. Retries cancel pending status reads before accepting a replacement run response, and never submit borrower evidence or change the other agent locally. Responses for another case/run are rejected. Current frontend checks mock HTTP responses and do not claim live Grok verification.

The repayment findings card renders independent progress, findings, open questions and retry controls. Record citations open the existing evidence/ledger view only when collection, ID and source reference match the saved investigation snapshot. Policy citations load the exact immutable version and hash or show an unavailable state. Run investigation stays disabled when the backend demo or model access is unavailable. Component tests use explicit synthetic findings, not live Grok results.

Cash-flow uses the same evidence-aware card with its own title, progress and retry action. Cited statement periods show the matching account, month and coverage status. A missing statement record can be opened even before a source document exists. Cash-flow findings remain observations/evidence requests and do not clear overdue results or configure Axis thresholds. Both cards use the saved run snapshot and API attempt state; a failed agent can retry while the other is still running. A saved cross-agent follow-up appears above the cards. Reopening the workspace loads the latest saved run. Broader history navigation and final acceptance verification remain separate work.

Final client validation checks availability booleans, agent identities/statuses, findings/citations and evidence record shapes before accepting API data into the query cache. Malformed responses produce a refresh/request error while the prior cached result remains usable.

Browser verification passed through the existing same-origin Vite proxy against isolated PostgreSQL and an explicitly mocked Grok transport: sourced assessment remained 96 days overdue, both agents ran, a forced cash-flow failure preserved repayment findings, independent retry recovered the missing August statement finding, both source records opened, one follow-up was recorded, and saved results survived reload. This is UI/integration verification, not live hosted-agent acceptance.

Direct separate-origin browser verification uncovered a backend CORS defect: its preflight allowlist omits Idempotency-Key. That backend repair remains required before separate-origin starts/retries can pass; using the local proxy does not prove the direct deployment path. Live Grok acceptance also remains pending backend credentials/model configuration. Do not claim Day 3 complete until these gaps are closed.
