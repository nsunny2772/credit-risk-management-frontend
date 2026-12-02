import type { Borrower, Evidence } from "@src/models/borrower.model";

export type AgentName = "repayment" | "cash_flow";
export type AgentStatus = "queued" | "running" | "completed" | "failed";

export type InvestigationCitation =
  | {
      kind: "record";
      collection: keyof Evidence;
      recordId: string;
      sourceRef: string | null;
    }
  | {
      kind: "policy";
      policyVersionId: string;
      version: string;
      clauseRef: string;
      contentSha256: string;
    };

export interface InvestigationFinding {
  id: string;
  summary: string;
  conclusion: "observation" | "needs_verification" | "inconclusive";
  citations: InvestigationCitation[];
  openQuestions: string[];
}

export interface InvestigationError {
  code: string;
  message: string;
  retryable: boolean;
}

export interface AgentAttempt {
  id: string;
  agent: AgentName;
  status: AgentStatus;
  model: string;
  startedAt: string | null;
  completedAt: string | null;
  findings: InvestigationFinding[];
  error: InvestigationError | null;
  toolCalls: number;
}

export interface InvestigationFollowUp {
  from: AgentName;
  to: AgentName;
  question: string;
  triggeringFindingId: string;
}

export interface InvestigationRun {
  id: string;
  caseId: string;
  createdAt: string;
  completedAt: string | null;
  inputs: {
    borrower: Borrower;
    evidence: Evidence;
  };
  agents: Record<AgentName, AgentAttempt>;
  followUp: InvestigationFollowUp | null;
}

export interface InvestigationRetry {
  agent: AgentName;
  failedAttemptId: string;
}
