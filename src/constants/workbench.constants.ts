import type {
  ApplicationRecord,
  DocumentRecord,
} from "@src/types/credit-workbench.types";

export const AGENT_LABELS: Record<string, string> = {
  cash_flow: "Cash-flow analysis",
  credit_history: "Credit history",
  debt_capacity: "Repayment capacity",
  policy_compliance: "Policy compliance",
};
export const PREVIEW_APPLICATIONS: ApplicationRecord[] = [
  {
    id: "10000000-0000-4000-8000-000000000001",
    borrowerName: "Meridian Engineering",
    borrowerType: "company",
    productCode: "SME_TERM",
    requestedAmountPaise: "150000000",
    termMonths: 36,
    purpose: "Purchase manufacturing equipment",
    currency: "INR",
    status: "awaiting_evidence",
    revision: 1,
    createdAt: "2026-12-11T06:30:00Z",
  },
  {
    id: "10000000-0000-4000-8000-000000000002",
    borrowerName: "Meadow Trading",
    borrowerType: "sole_proprietor",
    productCode: "SME_TERM",
    requestedAmountPaise: "75000000",
    termMonths: 24,
    purpose: "Working capital",
    currency: "INR",
    status: "draft",
    revision: 1,
    createdAt: "2026-12-10T06:30:00Z",
  },
];
export const PREVIEW_POLICIES: DocumentRecord[] = [
  {
    id: "20000000-0000-4000-8000-000000000001",
    type: "policy",
    applicationId: null,
    documentType: "policy",
    title: "Small business lending policy — sample",
    policyKey: "sme-policy",
    policyVersion: "2026.1",
    policyVersionId: "20000000-0000-4000-8000-000000000001",
    productCode: "SME_TERM",
    fileName: "sample-lending-policy.pdf",
    mediaType: "application/pdf",
    byteSize: 248000,
    sha256: "",
    status: "UPLOADED",
    processingStatus: "PARSED",
    createdAt: "2026-12-10T06:30:00Z",
  },
];

export const POLICY_PROCESSING_ACTIVE = [
  "UPLOADED",
  "QUEUED",
  "PROCESSING",
  "TEXTRACT_PROCESSING",
  "NORMALIZING",
  "VALIDATING",
  "PARSED",
  "CHUNKING",
];
export const POLICY_REFRESH_INTERVAL_MS = 5000;
export const POLICY_REFRESH_LIMIT = 24;
