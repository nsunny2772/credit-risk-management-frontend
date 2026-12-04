import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { http } from "@src/interceptor/interceptor";

export interface StatementDocument {
  id: string;
  caseId: string;
  requestId: string;
  sha256: string;
  width: number;
  height: number;
  createdAt: string;
}

const documentPath = (caseId: string, requestId: string) =>
  `/api/cases/${encodeURIComponent(caseId)}/evidence-requests/${encodeURIComponent(requestId)}/documents`;

export const useStatementDocuments = (
  caseId: string,
  requestId: string,
  enabled: boolean,
) =>
  useQuery({
    queryKey: ["statement-documents", caseId, requestId],
    queryFn: async () =>
      (
        await http.get<{ documents: StatementDocument[] }>(
          documentPath(caseId, requestId),
        )
      ).data.documents,
    enabled,
    retry: false,
  });

export const useStatementSource = (caseId: string, documentId: string | null) =>
  useQuery({
    queryKey: ["statement-source", caseId, documentId],
    queryFn: async ({ signal }) =>
      (
        await http.get<Blob>(
          `/api/cases/${encodeURIComponent(caseId)}/documents/${encodeURIComponent(documentId!)}/content`,
          { responseType: "blob", signal },
        )
      ).data,
    enabled: Boolean(documentId),
    retry: false,
    gcTime: 0,
  });

export const useUploadStatement = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({
      caseId,
      requestId,
      file,
      requestKey,
    }: {
      caseId: string;
      requestId: string;
      file: File;
      requestKey: string;
    }) =>
      (
        await http.post<StatementDocument>(
          documentPath(caseId, requestId),
          file,
          {
            headers: {
              "Content-Type": "image/png",
              "Idempotency-Key": requestKey,
            },
          },
        )
      ).data,
    retry: false,
    onSuccess: async (_data, variables) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["review-queue"] }),
        client.invalidateQueries({ queryKey: ["activity"] }),
        client.invalidateQueries({
          queryKey: [
            "statement-documents",
            variables.caseId,
            variables.requestId,
          ],
        }),
        client.invalidateQueries({ queryKey: ["borrower"] }),
      ]);
    },
  });
};
