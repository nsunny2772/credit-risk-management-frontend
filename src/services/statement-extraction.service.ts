import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { http } from "@src/interceptor/interceptor";
import type {
  StatementExtraction,
  StatementValues,
  StatementVerification,
} from "@src/models/statement-extraction.model";

const path = (caseId: string, documentId: string) =>
  `/api/cases/${encodeURIComponent(caseId)}/documents/${encodeURIComponent(documentId)}`;

export const useStatementExtractions = (caseId: string, documentId: string) =>
  useQuery({
    queryKey: ["statement-extractions", caseId, documentId],
    queryFn: async () =>
      (
        await http.get<{ extractions: StatementExtraction[] }>(
          `${path(caseId, documentId)}/extractions`,
        )
      ).data.extractions,
    refetchInterval: (query) =>
      query.state.data?.some((row) => row.status === "running") ? 2000 : false,
    retry: false,
  });

export const useExtractStatement = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({
      caseId,
      documentId,
      requestKey,
    }: {
      caseId: string;
      documentId: string;
      requestKey: string;
    }) =>
      (
        await http.post<StatementExtraction>(
          `${path(caseId, documentId)}/extractions`,
          {},
          { headers: { "Idempotency-Key": requestKey } },
        )
      ).data,
    retry: false,
    onSuccess: async (_data, variables) => {
      await client.invalidateQueries({
        queryKey: [
          "statement-extractions",
          variables.caseId,
          variables.documentId,
        ],
      });
    },
  });
};

export const useStatementVerifications = (caseId: string, documentId: string) =>
  useQuery({
    queryKey: ["statement-verifications", caseId, documentId],
    queryFn: async () =>
      (
        await http.get<{ verifications: StatementVerification[] }>(
          `${path(caseId, documentId)}/verifications`,
        )
      ).data.verifications,
    retry: false,
  });

export const useVerifyStatement = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({
      caseId,
      documentId,
      extractionId,
      values,
      requestKey,
    }: {
      caseId: string;
      documentId: string;
      extractionId: string;
      values: StatementValues;
      requestKey: string;
    }) =>
      (
        await http.post<StatementVerification>(
          `${path(caseId, documentId)}/verifications`,
          { extractionId, ...values, confirmed: true },
          { headers: { "Idempotency-Key": requestKey } },
        )
      ).data,
    retry: false,
    onSuccess: async (_data, variables) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["review-queue"] }),
        client.invalidateQueries({ queryKey: ["portfolio"] }),
        client.invalidateQueries({ queryKey: ["activity"] }),
        client.invalidateQueries({
          queryKey: [
            "statement-verifications",
            variables.caseId,
            variables.documentId,
          ],
        }),
        client.invalidateQueries({
          queryKey: ["evidence-requests", variables.caseId],
        }),
        client.invalidateQueries({ queryKey: ["borrower"] }),
      ]);
    },
  });
};
