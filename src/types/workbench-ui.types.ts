import type { ReactNode } from "react";

export interface PageHeadingProps {
  eyebrow?: string;
  title: string;
  description: string;
  action?: ReactNode;
}
export interface RequestStateProps {
  loading: boolean;
  error: unknown;
  retry: () => void;
}
export interface PolicyUploadValues {
  title: string;
  policyKey: string;
  policyVersion: string;
  productCode: string;
}
export interface StartAssessmentValues {
  policyVersionId: string;
  assessmentDate: string;
}
export interface ReviewFormValues {
  action: string;
  reason: string;
  acknowledgeLimitations: boolean;
}

export interface ApplicationFormValues {
  borrowerName: string;
  borrowerType: string;
  productCode: string;
  amount: string;
  termMonths: number;
  purpose: string;
}

export interface StatusProps {
  value: string;
}

export interface PolicyGovernanceProps {
  documents: import("@src/types/credit-workbench.types").DocumentRecord[];
}
export interface PolicyApprovalValues {
  action: "approve" | "retire";
  effectiveFrom?: string;
  effectiveTo?: string;
  reason: string;
  confirm: boolean;
}

export interface RuleDraftRow {
  id: string;
  metric: "dti" | "dscr" | "net_cash_flow";
  operator: string;
  threshold: string;
  points: number;
  mandatory: boolean;
  sourceId: string;
  quote: string;
}
export interface RuleDraftValues {
  version: string;
  rules: RuleDraftRow[];
}
export interface RuleSearchValues {
  query: string;
  assessmentDate: string;
}
export interface RuleTransitionValues {
  reason: string;
  confirm: boolean;
}
