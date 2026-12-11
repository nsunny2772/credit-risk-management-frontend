# Agentic Credit Risk Workbench — Frontend

React, TypeScript, Ant Design and Vite interface for multi-tenant pre-loan applications. The authoritative scope is [the revised brief](docs/product-brief.md).

The current desktop workbench provides policy uploads, application review, financial-source verification, policy and rule management, investigations, reports and operations views. It has no login integration. The retired organization-login client has been removed; its legacy API client remains blocked rather than sending unauthenticated protected requests.

Configure ignored `.env` with `VITE_API_BASE_URL=http://127.0.0.1:3001` and the workspace settings described below. The backend uses local PostgreSQL. No database credentials, AWS credentials or model API keys belong in Vite variables. Backend access checks remain independent of this UI cleanup.

```sh
npm ci
npm run dev
npm run check
npm run format:check
```

For historical monitoring-only regression use explicit `VITE_APPLICATION_MODE=legacy_demo` with a correspondingly configured synthetic backend. Previous immutable monitoring history is preserved; it is not relabeled as new applications.

This feature delivers the new application workspace and identity client. Policy onboarding/approval screens, document extraction/review, live four-agent execution, scored reports and authorized lending decisions remain to be implemented against the revised backend APIs. Unit fixtures are not hosted identity/model acceptance.

## Original uploads

The organization workspace includes policy uploads and per-application borrower documents, with role-aware controls, upload progress, retry-safe reservations and temporary downloads. Missing backend storage configuration disables upload controls. Stored originals are labeled unprocessed and unverified; uploading does not approve policies, run OCR or index documents. Cloud credentials belong only in backend configuration. Live S3 verification is pending user configuration.

## Current credit workbench UI

The default UI now provides a sign-in-free workbench with overview, policy uploads/source inspection and sourced Q&A, application creation/listing, preserved assessment selection, four independent agent cards and targeted retry, borrower-evidence viewing, metric snapshots, rule results, human review history/actions and report creation/download. The legacy monitoring UI remains behind its existing application-mode setting.

Without `VITE_WORKSPACE_ID`, the new workspace is a clearly labelled, read-only preview with sample records. It never fabricates completed investigations, scores or saved decisions. To select the existing backend workspace, configure that ID and `VITE_API_BASE_URL` (or the Vite proxy). There is no sign-in, organisation creation or tenant-selection screen in the new UI. The backend still requires its existing access controls: the unauthenticated client will surface actual access errors, not bypass them or pretend saves succeeded. Backend auth removal is outside this frontend change.

Typed services match the current upload contract: `type`, `attachments`, SHA-256 metadata, presigned S3 PUT and explicit completion. New API calls use object arguments and keep idempotency keys for retriable submissions. No credentials are sent to S3. Borrower uploads are unavailable in the current backend; the evidence screen states this explicitly. No manual chunk acceptance UI is included. Automatic quality-gated indexing still requires a separate backend change. Reports are printable HTML, not PDF.

The supplied Cohere-inspired design is adapted to a compact analyst application: white/stone surfaces, deep green/navy panels, near-black pill actions, restrained links and local font fallbacks. Proprietary fonts are not included. The user-supplied design guidance is kept locally and ignored.

Only lint, types, build and formatting are checked for this change. No test cases, integration tests, live API/provider requests or browser walkthrough were executed.

### Financial evidence verification UI

The evidence tab includes statement processing/retry, source-version/page selection, original-file access and a structured verification form. Signed normalized artifacts are checksum-checked and matched to the selected document before use. Exact numeric source values are selected from text/table cells; source IDs and references are attached automatically. Analysts explicitly classify figures and confirm the monthly period and verification notes. Credits are not automatically treated as income. Missing inputs remain missing, and old assessments retain their pinned metric snapshots. This UI supports current PDF bank-statement extraction only; it does not enable the backend's disabled borrower-upload feature. Static checks only; no API/provider calls or test execution.

### Policy version governance UI

Policies includes a source-review panel with effective dates, approval/retirement reasons and explicit confirmation. It opens the original document and submits only the selected action's fields. The current backend list exposes document processing, not saved policy approval state; the panel therefore reports an outcome only from an actual successful mutation response and does not infer approval from an uploaded PDF. Automatic indexing and backend access setup remain separate blockers; no chunk-approval UI or backend bypass was added. Static validation only, without tests or integration execution.

### Rule-set management UI

The policy page now supports structured candidate definitions, policy-source search and quote selection, exact ratio/paise thresholds, integer points, required criteria, review and activation. Analysts do not enter raw chunk IDs or JSON. Source quotes must match returned passages; total possible points are validated before submission. No candidate executes merely because it was created. The backend retains final authority over independent review, policy approval and activation. No retrieval-quality claim or live execution is made.

### Dedicated audit and operations UI

Review audit selects an application and preserved assessment, paginates review events, filters the loaded page and exposes recorded reasons, actor/time, warnings and metric/rule snapshot references. Deep links open the exact selected assessment, including records outside the latest assessment list, without substituting current metrics for missing historical snapshots. This is review-action history only; the backend does not yet expose a general audit-event feed.

Operations shows database/queue dependency status and a bounded sample of failed/active/waiting/delayed jobs. Unknown status stays unknown. Counts are clearly labelled as samples, and payloads/credentials are not displayed. Retry navigation points back to domain screens rather than mutating the queue directly. No live calls or operational acceptance were executed.

Integration settings belong in backend/.env: Cohere API key plus explicit embedding model/profile/dimensions, AWS region and private bucket with an AWS profile/IAM role (or runtime IAM credentials), explicit Bedrock model IDs, and enabled provider flags. PostgreSQL and Redis connection URLs must be configured. Do not place provider keys, AWS secrets or bearer tokens in VITE_ variables. Existing backend authentication, automatic indexing, policy-state reads and disabled borrower uploads remain backend integration gaps, not completed frontend changes.

## Local API workspace

With backend `LOCAL_WORKSPACE_ENABLED=true`, leave `VITE_WORKSPACE_ID` empty. The service resolves the server-managed workspace from `/api/underwriting/workspace` and shares it across all API paths. Failed resolution is retried on the next request; it never falls back to sample records. Set `VITE_WORKBENCH_PREVIEW=true` explicitly for the read-only UI preview. The normal default now uses real APIs.

The desktop UI makes no login/token requests. Existing JWT requirements outside backend local mode remain; missing access returns an error. API and provider integration have not been exercised; only static checks run.

## Policy processing progress

Policy lists refresh while extraction/chunking is active, and the source drawer shows embedding-run status with a manual refresh action. Automatic refresh is bounded to 24 successful updates at five-second intervals and stops on errors. Source extraction now supports page navigation. Indexing is technical processing, not policy approval. No upload, worker or provider calls were exercised.

## S3 and CloudFront delivery

The workflow runs the existing CI checks on pushes and PRs. After CI passes, a push to `main` deploys the frontend through Marketplace actions: AWS login, S3 uploads, then CloudFront invalidation. Manual runs can also deploy when `main` is selected. Feature branches and PRs never deploy.

Set repository variable `FRONTEND_DEPLOY_ENABLED=true` only after AWS hosting is ready. Create GitHub environment `frontend-production`, restrict it to `main`, and set:

| Variable                              | Value                                                                 |
| ------------------------------------- | --------------------------------------------------------------------- |
| `FRONTEND_AWS_ROLE_ARN`               | AWS role trusted by GitHub OIDC for this repository/environment       |
| `FRONTEND_S3_BUCKET`                  | Dedicated frontend bucket, separate from policy documents             |
| `FRONTEND_CLOUDFRONT_DISTRIBUTION_ID` | CloudFront distribution ID                                            |
| `AWS_REGION`                          | `us-east-1`                                                           |
| `VITE_WORKBENCH_PREVIEW`              | `true` initially; explicitly `false` when the hosted backend is ready |
| `VITE_API_BASE_URL`                   | Hosted HTTPS backend URL for live API mode                            |
| `VITE_WORKSPACE_ID`                   | Existing backend workspace UUID for live API mode                     |

Use a private S3 REST origin with CloudFront OAC, default root object `index.html`, HTTPS and SPA route handling. The workflow does not create or configure AWS resources. Its role needs `s3:ListBucket` on the hosting bucket, `s3:PutObject` on its objects, and `cloudfront:CreateInvalidation` on the distribution. GitHub uses temporary OIDC credentials; no IAM access keys are stored in source or GitHub secrets.

The pinned Marketplace actions are `aws-actions/configure-aws-credentials`, `keithweaver/aws-s3-github-action` and `chetan/invalidate-cloudfront-action`. Hashed assets upload first and remain cached; pages upload afterward with revalidation. Old assets are retained and no public ACL or deletion is requested. CloudFront invalidation is requested after both uploads; the action does not wait for global propagation.

No custom deployment scripts, staging infrastructure, automatic rollback or provisioning are included. The current localhost-only backend cannot serve the public frontend; initial hosting uses explicit preview mode. No deployment has been run.
