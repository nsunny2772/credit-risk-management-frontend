import type { CheckStatus } from "@src/models/assessment.model";
import type { Borrower } from "@src/models/borrower.model";
import type { EvidenceRequest } from "@src/services/evidence-request.service";

export interface PortfolioBorrower extends Borrower {
  overduePaise: string;
  daysOverdue: number;
  missingStatementMonths: number;
  openCaseCount: number;
  openRequestCount: number;
  lastAssessmentId: string | null;
  lastAssessmentStatus: CheckStatus | null;
}

export interface ReviewQueueData {
  cases: {
    id: string;
    borrowerId: string;
    borrowerName: string;
    title: string;
    status: "open" | "closed";
    createdAt: string;
    openRequestCount: number;
    unallocatedTransferCount: number;
  }[];
  requests: (EvidenceRequest & {
    borrowerId: string;
    accountId: string;
    period: string;
    documentCount: number;
  })[];
}

export interface ActivityEvent {
  id: string;
  kind: string;
  occurredAt: string;
  caseId: string;
  borrowerId: string;
  recordId: string;
  detail: Record<string, unknown>;
}

export interface PolicyCheckConfiguration {
  id: string;
  name: string;
  status: "configured" | "not_configured";
  policyVersionId: string | null;
  assessmentDate: string | null;
  description: string;
}
