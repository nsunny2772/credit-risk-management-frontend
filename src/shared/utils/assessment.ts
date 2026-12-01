import type { CheckStatus } from "@src/models/assessment.model";

export const checkLabels: Record<CheckStatus, string> = {
  criterion_met: "Criterion met",
  criterion_not_met: "Criterion not met",
  out_of_scope: "Outside configured scope",
  not_configured: "Not configured",
};

export const checkColor = (status: CheckStatus) =>
  status === "criterion_met"
    ? "gold"
    : status === "criterion_not_met"
      ? "green"
      : "default";
