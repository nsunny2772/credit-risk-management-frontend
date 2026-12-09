# Agentic Credit Risk Workbench — Frontend

React, TypeScript, Ant Design and Vite interface for multi-tenant pre-loan applications. The authoritative scope is [the revised brief](docs/product-brief.md).

The new default workspace includes account sign-up/sign-in via Neon Auth, organization onboarding/selection, role-aware application creation, application listing and loan details. Organization data queries are scoped by identity and organization and cleared after sign-out. Application amounts use integer-paise conversion and creation retries use idempotency keys. The four intended investigation roles are displayed with an explicit awaiting-setup state; no running agents, score or eligibility recommendation is invented.

Configure ignored `.env` with `VITE_APPLICATION_MODE=underwriting`, `VITE_API_BASE_URL=http://127.0.0.1:3001`, and the actual `VITE_NEON_AUTH_URL` once identity is provisioned. The backend uses local PostgreSQL. No database credentials or model API keys belong in Vite variables. Missing identity configuration displays an explicit setup state rather than exposing the legacy demo. Sign-in requires a real configured Auth service; this feature does not provision it.

```sh
npm ci
npm run dev
npm run check
npm run format:check
```

For historical monitoring-only regression use explicit `VITE_APPLICATION_MODE=legacy_demo` with a correspondingly configured synthetic backend. Previous immutable monitoring history is preserved; it is not relabeled as new applications.

This feature delivers the new application workspace and identity client. Policy onboarding/approval screens, document extraction/review, live four-agent execution, scored reports and authorized lending decisions remain to be implemented against the revised backend APIs. Unit fixtures are not hosted identity/model acceptance.

## Original uploads

Policy uploads initialize a reservation, PUT directly to private S3 using the returned signed headers, and confirm only after storage success. The signed request uses a separate HTTP client without application authentication headers or cookies. Retry initialization refreshes expired URLs and recovers already-uploaded originals. Stored documents remain unprocessed and unverified. New borrower uploads are deferred; existing originals remain viewable. Backend AWS credentials and bucket CORS must be configured for live use.
