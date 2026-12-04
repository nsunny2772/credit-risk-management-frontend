import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { http } from "@src/interceptor/interceptor";

export interface EvidenceRequest {
  id: string;
  caseId: string;
  statementId: string;
  status: "open" | "fulfilled";
  createdAt: string;
  fulfilledAt: string | null;
}

export const useEvidenceRequests = (caseId: string) =>
  useQuery({
    queryKey: ["evidence-requests", caseId],
    queryFn: async () =>
      (
        await http.get<{ requests: EvidenceRequest[] }>(
          `/api/cases/${encodeURIComponent(caseId)}/evidence-requests`,
        )
      ).data.requests,
    retry: false,
    enabled: Boolean(caseId),
  });

export const useRequestStatement = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({
      caseId,
      statementId,
      requestKey,
    }: {
      caseId: string;
      statementId: string;
      requestKey: string;
    }) =>
      (
        await http.post<EvidenceRequest>(
          `/api/cases/${encodeURIComponent(caseId)}/evidence-requests`,
          { statementId },
          { headers: { "Idempotency-Key": requestKey } },
        )
      ).data,
    retry: false,
    onSuccess: async (_result, variables) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["review-queue"] }),
        client.invalidateQueries({ queryKey: ["portfolio"] }),
        client.invalidateQueries({ queryKey: ["activity"] }),
      ]);
      await client.invalidateQueries({
        queryKey: ["evidence-requests", variables.caseId],
      });
    },
  });
};
