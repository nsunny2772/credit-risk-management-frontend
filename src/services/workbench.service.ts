import { useQuery } from "@tanstack/react-query";

import { http } from "@src/interceptor/interceptor";
import type { SavedAssessment } from "@src/models/assessment.model";
import type { InvestigationRun } from "@src/models/investigation.model";
import type {
  ActivityEvent,
  PolicyCheckConfiguration,
  PortfolioBorrower,
  ReviewQueueData,
} from "@src/models/workbench.model";
import { investigationRunSchema } from "@src/shared/utils/investigation";

export const usePortfolio = () =>
  useQuery({
    queryKey: ["portfolio"],
    queryFn: async () =>
      (await http.get<{ borrowers: PortfolioBorrower[] }>("/api/portfolio"))
        .data.borrowers,
    retry: false,
  });
export const useReviewQueue = () =>
  useQuery({
    queryKey: ["review-queue"],
    queryFn: async () =>
      (await http.get<ReviewQueueData>("/api/review-queue")).data,
    retry: false,
  });
export const usePolicyConfiguration = () =>
  useQuery({
    queryKey: ["policy-configuration"],
    queryFn: async () =>
      (
        await http.get<{ checks: PolicyCheckConfiguration[] }>(
          "/api/policies/configuration",
        )
      ).data.checks,
    retry: false,
  });
export const useActivity = (caseId?: string) =>
  useQuery({
    queryKey: ["activity", caseId ?? "all"],
    queryFn: async () =>
      (
        await http.get<{ events: ActivityEvent[]; limit: number }>(
          caseId
            ? `/api/cases/${encodeURIComponent(caseId)}/activity`
            : "/api/activity",
        )
      ).data,
    retry: false,
  });

export const useActivityRecord = (event: ActivityEvent | null) =>
  useQuery({
    queryKey: ["activity-record", event?.caseId, event?.id],
    queryFn: async () => {
      if (!event) throw new Error("No activity record selected");
      if (event.kind === "assessment_recorded") {
        const assessment = (
          await http.get<SavedAssessment>(
            `/api/cases/${encodeURIComponent(event.caseId)}/assessments/${encodeURIComponent(event.recordId)}`,
          )
        ).data;
        if (
          assessment.caseId !== event.caseId ||
          assessment.id !== event.recordId
        )
          throw new Error("Assessment does not match this event");
        return { kind: "assessment" as const, assessment };
      }
      if (typeof event.detail.eventSequence !== "string")
        throw new Error("No recorded investigation snapshot");
      const record = (
        await http.get<{ run: InvestigationRun; recordedAt: string }>(
          `/api/cases/${encodeURIComponent(event.caseId)}/investigation-events/${encodeURIComponent(event.detail.eventSequence)}`,
        )
      ).data;
      if (
        !investigationRunSchema.isValidSync(record.run, { strict: true }) ||
        record.run.caseId !== event.caseId ||
        record.run.id !== event.recordId
      )
        throw new Error("Investigation snapshot does not match this event");
      return { kind: "investigation" as const, ...record };
    },
    enabled: Boolean(
      event &&
      (event.kind === "assessment_recorded" ||
        event.kind.startsWith("investigation_")),
    ),
    retry: false,
  });
