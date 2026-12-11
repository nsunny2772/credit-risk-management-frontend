export interface ApplicationRecord {
  id: string;
  borrowerName: string;
  borrowerType: string;
  productCode: string;
  requestedAmountPaise: string;
  termMonths: number;
  purpose: string;
  currency: "INR";
  status: string;
  revision: number;
  createdAt: string;
}
export type ApplicationDraft = Pick<
  ApplicationRecord,
  | "borrowerName"
  | "borrowerType"
  | "productCode"
  | "requestedAmountPaise"
  | "termMonths"
  | "purpose"
  | "currency"
>;
export interface DocumentRecord {
  id: string;
  type: "policy" | "borrower";
  applicationId: string | null;
  documentType: string;
  title: string;
  policyKey: string | null;
  policyVersion: string | null;
  policyVersionId: string | null;
  productCode: string | null;
  fileName: string;
  mediaType: string;
  byteSize: number;
  sha256: string;
  status: string;
  processingStatus: string;
  createdAt: string;
}
export interface Page<T> {
  nextCursor: string | null;
  applications?: T[];
  attachments?: T[];
}
export interface CursorInput {
  after?: string;
}
export interface Selection {
  id: string;
}
export interface ApplicationSelection {
  applicationId: string;
}
export interface AssessmentSelection extends ApplicationSelection {
  assessmentId: string;
}
export interface PolicySelection {
  policyVersionId: string;
}
export interface RequestIdentity {
  requestKey: string;
}
export interface PolicyUpload extends RequestIdentity {
  file: File;
  title: string;
  policyKey: string;
  policyVersion: string;
  productCode: string;
  onProgress?: (progress: number) => void;
}
export interface SourceReference {
  type: string;
  id: string;
  quote?: string;
}
export interface Finding {
  category: string;
  summary: string;
  references: SourceReference[];
}
export interface AgentResult {
  status: string;
  result: { findings: Finding[]; policySources?: PolicyPassage[] } | null;
  errorCode: string | null;
}
export interface AssessmentRecord {
  id: string;
  applicationId: string;
  applicationRevision: number;
  metricRunId: string | null;
  policyVersionId: string;
  assessmentDate: string;
  status: string;
  model: string;
  agents: Record<string, AgentResult>;
  createdAt: string;
}
export interface Metric {
  id: string;
  status: string;
  unit: string;
  value: string | null;
  numerator: string | null;
  denominator: string | null;
}
export interface MetricRun {
  id: string;
  applicationRevision: number;
  result: { formulaVersion: string; period: string; metrics: Metric[] };
  createdAt: string;
}
export interface MetricInput {
  type: string;
  amountPaise: string;
  documentId: string;
  extractionId: string;
  page: number;
  elementId: string;
  quote: string;
}
export interface FinancialCalculation {
  period: string;
  verificationReason: string;
  inputs: MetricInput[];
}
export interface ReviewEvent {
  id: string;
  revision: number;
  action: string;
  stateAfter: string;
  reason: string;
  actorSubject: string;
  createdAt: string;
  acknowledgedLimitations: boolean;
  warnings?: string[];
  metricRunId?: string | null;
  ruleEvaluationId?: string | null;
  applicationRevision?: number;
}
export interface RuleOutcome {
  ruleId: string;
  metric: string;
  threshold: string;
  unit: string;
  operator: string;
  outcome: string;
  points: number;
  possiblePoints: number;
  observedValue: string | null;
  source: { chunkId: string; quote: string };
}
export interface RuleEvaluation {
  id: string;
  result: {
    status: string;
    score: number | null;
    maximumScore: number;
    signal: string;
    results: RuleOutcome[];
  } | null;
}
export interface ReviewBundle {
  assessment: AssessmentRecord;
  application: ApplicationRecord;
  warnings: string[];
  metric: MetricRun | null;
  evaluation: RuleEvaluation | null;
  review: {
    state: string;
    revision: number;
    latest: ReviewEvent | null;
    decision: ReviewEvent | null;
  };
}
export interface ReportRecord {
  id: string;
  version: number;
  status: string;
  sha256: string | null;
  createdAt: string;
}
export interface Download {
  url: string;
  expiresAt: string;
}
export interface ApplicationCreate extends RequestIdentity {
  input: ApplicationDraft;
}
export interface AssessmentStart extends ApplicationSelection, RequestIdentity {
  policyVersionId: string;
  assessmentDate: string;
}
export interface AssessmentRetry extends AssessmentSelection, RequestIdentity {
  agent: string;
}
export interface ReviewActionInput
  extends AssessmentSelection, RequestIdentity {
  action: string;
  reason: string;
  expectedRevision: number;
  acknowledgeLimitations: boolean;
}
export interface PolicyQuery extends PolicySelection {
  query: string;
  productCode: string;
  assessmentDate: string;
}
export interface PolicyPassage {
  chunkId: string;
  text: string;
  score: number;
  policyVersion: string;
  documentId: string;
  pageStart: number;
  pageEnd: number;
  clauseReference: string | null;
  sectionPath: string[];
}
export interface PolicyAnswer {
  status: string;
  claims: { text: string; citations: { chunkId: string; quote: string }[] }[];
  sources: PolicyPassage[];
}
export interface RuleDefinition {
  version: string;
  methodology: "sum_passed_points";
  rules: {
    id: string;
    metric: string;
    operator: string;
    threshold: string;
    unit: string;
    points: number;
    mandatory: boolean;
    source: { chunkId: string; quote: string };
  }[];
}
export interface RuleSet {
  id: string;
  version: string;
  status: string;
  definition: RuleDefinition;
}
export interface ReportSelection extends AssessmentSelection {
  reportId: string;
}
export interface DocumentListInput extends CursorInput {
  type: "policy" | "borrower";
  applicationId?: string;
}

export interface ExtractionPage {
  totalPages: number;
  page: {
    pageNumber: number;
    elements: {
      id: string;
      type: string;
      text: string;
      confidence: number | null;
      sectionPath: string[];
    }[];
  };
}

export interface MetricCalculationSelection extends ApplicationSelection {
  calculation: FinancialCalculation;
}
export interface ReviewHistorySelection extends AssessmentSelection {
  beforeRevision?: number;
}
export interface ReportCreation extends AssessmentSelection, RequestIdentity {}
export interface RuleSetCreation extends PolicySelection, RequestIdentity {
  definition: RuleDefinition;
}
export interface PolicyTransition extends PolicySelection {
  action: "approve" | "retire";
  reason: string;
  effectiveFrom?: string;
  effectiveTo?: string | null;
}

export type MetricCalculationResult = MetricRun["result"] & {
  id: string;
  applicationId: string;
  applicationRevision: number;
  verification: string;
  verifiedBy: string;
};

export interface PolicyVersionRecord {
  id: string;
  version: string;
  status: string;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
}

export interface RuleSetTransition extends PolicySelection {
  ruleSetId: string;
  action: "review" | "activate";
  reason: string;
}

export interface PolicyExtractionSelection extends Selection {
  page?: number;
}
