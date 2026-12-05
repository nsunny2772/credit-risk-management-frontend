# Credit Risk Frontend

Independent React, TypeScript, Vite and Ant Design application. Requires Node.js 24 and npm 11.

Day 3 progress: the borrower Investigations tab now connects Run investigation, independent agent progress, cited evidence and failed-agent retries to the backend APIs. Controls require backend demo/model availability. Saved findings remain visible on refresh failures. Hosted Grok verification remains pending credentials; frontend tests use explicit synthetic responses. See [investigation behavior](docs/investigation-contract.md).

Final client checks validate network response shapes before caching. Browser walkthroughs passed through both the development proxy and direct separate-origin API requests after the backend Idempotency-Key CORS repair. These checks used an explicitly mocked Grok transport. Real hosted-model verification remains outstanding; Day 3 acceptance is not yet complete.

From this folder:

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:5173. Start the backend separately. Vite proxies `/health` and `/api` to http://127.0.0.1:3001; update vite.config.ts if the API port changes.

The status screen calls `/health/ready` through the backend and displays API and PostgreSQL readiness. Database credentials belong only in `backend/.env`; never put them in Vite variables.

`npm run check` runs lint, strict type checks, tests and a production build. `npm run format` formats source files. `npm run build` writes production assets to dist/.

Views live in src/views; reusable components in src/shared/components; API calls and query hooks in src/services; the shared Axios client in src/interceptor. Use arrow functions, named handlers, @src imports and SCSS modules. Forms use React Hook Form and Yup. Tests use Vitest and Testing Library.

For a separately hosted API, configure VITE_API_BASE_URL and the serving proxy/origin policy. Vite environment values are public; never put secrets in them.

Dependencies and build output are intentionally absent from the source tree. The backend lives in the separate [backend repository](https://github.com/nsunny2772/credit-risk-management-backend).

## Project scope

This app is part of the Agentic Credit Risk Workbench for monitoring existing small-business loans. Version one uses synthetic records, deterministic sourced policy checks, exactly two investigation agents, and analyst-verified evidence. The existing implementation is a scaffold; borrower data, policy checks, and agents remain planned work.

GitHub Actions checks formatting, lint, types, tests, and the production build for this repository.

## Branch workflow

Use task branches → pull request into dev → pull request into main. The repository split is on `task/setup`.

## Day 1 progress

The workbench now reads the seeded backend: portfolio → borrower B-2084 → evidence tabs → source drawers. The overview shows ledger-derived overdue balance, elapsed days, missing statement periods and a review-case summary. Evidence views include both loans, schedules, verified posted repayments, unallocated transfers, coverage and transactions. The Policies page opens the exact stored RBI passage with version/scope and the reference-only Axis document. Activity shows the seeded case; no policy or agent runs are fabricated.

Set `API_PROXY_TARGET=http://127.0.0.1:3001` in an ignored `.env` for local development. Leave `VITE_API_BASE_URL` empty to use this development proxy; for a deployed frontend, set `VITE_API_BASE_URL` to the backend origin at build time and configure that frontend origin in backend CORS. Never put database or model secrets in Vite variables. Production hosting must rewrite browser routes to index.html; the backend remains API-only.

The demo date is 4 September 2026. Expected summary: ₹24,000 overdue, 96 days, one missing statement month. Inspect the unallocated ₹24,000 transfer separately from the repayment ledger. Axis-specific checks remain Not configured. Run investigation is disabled until the actual two-agent workflow is available. Policy calculations, agent execution, uploads/verification and reassessment remain later-day work.

Verified against the local compiled API and isolated PostgreSQL: portfolio navigation, borrower summary, evidence tabs, transfer/ledger drawer, missing August coverage, and the RBI source/version drawer. Existing lint, type checks, two frontend tests and production build pass. Vite reports a non-blocking bundle-size warning; no generated output or dependencies are kept in this repository. Hosted model access is deferred by the user, and local PaddleOCR setup is still pending in the backend.

Day 1 uses six frontend commits on task/day-1. The first carries forward the existing setup commit because dev had only the initial README; the other five add contracts, navigation, borrower overview, evidence inspection and policy/integration states.

## Day 2 progress

Borrower B-2084 now supports Run/Rerun assessment, a criterion result card and selection of previous saved runs. View calculation and source clause opens the original schedule amounts, verified repayments, elapsed-day comparison and exact policy text/version. Calculation evidence links open the records preserved with that run, rather than substituting current records. Activity links to saved assessments.

Cash-flow changes are observations from verified statement periods; missing August cash flow remains Unknown. Axis-specific checks remain Not configured. Unsupported policy/scope results are displayed without implying a zero overdue balance. Agent execution remains disabled until Day 3.

The assessment mutation sends no financial inputs. It retains a UUID request key across unconfirmed retries and uses a new key after success. Failed refreshes or reruns preserve earlier results. Vite configuration and the separate API-origin setup remain unchanged.

Verified: lint, strict types, seven frontend component tests, production build and a local browser walkthrough against the compiled API and isolated PostgreSQL. Day 2 features are delivered through feature-named task branches, with one commit per PR into dev. CI passes and the PR merges before the next feature commit is created. The earlier hourly batch schedule was removed at the user’s request. Main promotion and deployment remain separate actions.

## Day 4 progress

The borrower workspace Evidence tab now shows missing statement periods and lets the analyst save a request against the existing review case. Saved requests survive reload, repeated clicks are disabled while saving, and an uncertain failure retains the same request key for retry. The screen preserves missing coverage until evidence is verified; creating a request does not change repayments or the overdue result.

This requires the backend evidence-request API and its explicitly enabled synthetic workflow (`EVIDENCE_ENABLED=true`). When that API is unavailable, the screen shows a retry action and disables requests. Statement upload, local OCR, verification and reassessment comparison are still in progress.

Statement requests now open an upload/source drawer. It accepts one synthetic PNG, previews the selected page, preserves the upload key on failure, lists saved originals, and fetches source images as blobs through the configured API client. Object URLs are released after use, including for a separate backend origin. Upload marks evidence pending verification; editable OCR review and assessment comparison are still pending.

OCR review now shows the original page beside editable extracted fields. Confidence indicators link to highlighted source regions. The analyst must reconcile balances and explicitly confirm the reviewed values; statement amounts use exact integer paise. Failed verification submissions retain their request key, and fulfilled requests keep their source viewer. The verification action is disabled when its server API or the original source is unavailable; the backend verification/reassessment feature is the next Day 4 step.

Assessment comparison now shows the latest run beside an earlier saved run, including coverage, inflow/outflow observations, evidence-recording time and unchanged overdue results. Each evidence drawer reads its saved snapshot; source-linked statement records can open the immutable original page. The borrower header distinguishes the financial assessment date from later evidence review. Fulfilled requests preserve source viewing and disable further extraction/verification of alternative uploads.

## V1 workbench screens

Portfolio now shows verified-ledger overdue flags, statement gaps, open cases/requests and the latest saved policy result. Review queue tracks open and fulfilled requests while retaining the separate transfer-allocation warning. Policies distinguishes the configured dated RBI check from public reference documents and unconfigured Axis thresholds. Case Activity and Audit log open exact saved assessments, source images and historical agent-event snapshots, rather than substituting later retries. Navigation links into the relevant borrower tab.

Current verification: 46 frontend tests, formatting, lint, strict types and production build pass. The complete browser demo and final API lifecycle regression are the remaining acceptance steps. Live hosted Grok execution remains deferred by the user; model-double checks are labelled separately.

## V1 implementation and browser acceptance

The complete synthetic borrower journey passed in the browser: both evidence-backed investigations, source inspection, independent failure/retry, statement request and PNG upload, real local PaddleOCR, editable source-linked review, reconciliation/confirmation gating, verification and a fresh assessment with earlier/current comparison. Review queue, policy configuration, audit snapshots and reload persistence were checked. August coverage/cash-flow observations update while overdue stays ₹24,000/96 days, Axis remains Not configured and the transfer stays unallocated.

Final UI polish keeps the original page visible while reviewing long forms, shows actual local recorded times and distinguishes immutable ingestion notes from current dated demo configuration. A regression protects read-only source viewing after request fulfilment. Frontend checks: 47 tests plus format/lint/types/build. Backend acceptance: 76 tests without skips and actual local OCR. Grok transport was explicitly mocked for repeatability; live hosted acceptance remains deferred. See [the demo walkthrough and boundaries](docs/v1-demo.md). Main and deployments are unchanged.
