import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { http } from "@src/interceptor/interceptor";
import type { SavedAssessment } from "@src/models/assessment.model";

export const getAssessments = async (caseId: string) =>
  (
    await http.get<{ assessments: SavedAssessment[] }>(
      `/api/cases/${encodeURIComponent(caseId)}/assessments`,
    )
  ).data.assessments;

export const createAssessment = async ({
  caseId,
  requestKey,
}: {
  caseId: string;
  requestKey: string;
}) =>
  (
    await http.post<SavedAssessment>(
      `/api/cases/${encodeURIComponent(caseId)}/assessments`,
      {},
      { headers: { "Idempotency-Key": requestKey } },
    )
  ).data;

export const useAssessments = (caseId: string) =>
  useQuery({
    queryKey: ["assessments", caseId],
    queryFn: () => getAssessments(caseId),
    enabled: Boolean(caseId),
  });

export const useRunAssessment = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: createAssessment,
    retry: false,
    onSuccess: async (_data, variables) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["portfolio"] }),
        client.invalidateQueries({ queryKey: ["activity"] }),
        client.invalidateQueries({
          queryKey: ["assessments", variables.caseId],
        }),
        client.invalidateQueries({ queryKey: ["borrower"] }),
      ]);
    },
  });
};
