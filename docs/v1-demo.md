# V1 demo and verified boundaries

Start the backend with an isolated synthetic PostgreSQL database, apply migrations, seed B-2084 and load the curated policies. Configure local OCR as described in the backend's `docs/day-4-evidence.md`. Set the frontend API origin or its Vite proxy target in an ignored `.env` file. Keep credentials in backend `.env` only.

1. Open Portfolio, then B-2084. Record the initial assessment: ₹24,000 unpaid, 96 days overdue and missing August statement coverage.
2. In Investigations, run both agents. Open T-24000 and compare it with the repayment ledger; open S-2026-08 and inspect its missing period. Each finding also links to the exact retrieved clause/version. One cross-agent follow-up is bounded by workflow code.
3. In Evidence, request August's statement and upload backend fixture `fixtures/statement-2026-08.png` through the file chooser. It becomes pending verification without adding approved account activity.
4. Extract locally. Review the original beside editable values and source-region confidence indicators. An inconsistent closing balance is rejected. Confirm all reviewed values and verify the statement.
5. Rerun assessment. Compare earlier and latest coverage and cash-flow observations, and open earlier saved evidence. August inflow is ₹1,10,000, outflow ₹85,000 and inflow change -8.33%. Overdue stays ₹24,000/96 days; Axis remains Not configured and T-24000 remains unallocated.
6. Inspect Review queue, Policies and Audit. Fulfilled requests remain in history. Historical agent-event snapshots retain the findings recorded then, including the missing statement before it was verified. Reload retains assessment and source history.

Browser acceptance passed against separate local frontend/backend origins, actual local PostgreSQL and actual PaddleOCR. Agent calls used the explicitly named backend Grok transport double: independent queued/running/completed states, controlled cash-flow failure, targeted retry preserving repayment findings, correct source drawers and one follow-up were exercised. **This does not prove hosted Grok execution.** Hosted settings and live acceptance remain deferred by the user; ordinary app operation does not silently substitute a mock provider.

Final frontend checks: 47 tests, formatting, lint, strict types and production build. Final backend checks: 76 tests with none skipped, formatting, lint, strict types and production build. Existing Vite bundle-size/config warnings are non-blocking. Version-one implementation is delivered into dev through feature PRs; main promotion and deployment are separate actions. Production identity, bank integrations, recurring monitoring and bank approval routing remain final-version work.
