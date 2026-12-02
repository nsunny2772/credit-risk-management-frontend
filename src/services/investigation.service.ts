import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { http } from "@src/interceptor/interceptor";
import type {
  InvestigationRetry,
  InvestigationRun,
} from "@src/models/investigation.model";
import { investigationRunSchema } from "@src/shared/utils/investigation";

const path = (caseId: string) =>
  `/api/cases/${encodeURIComponent(caseId)}/investigations`;
const key = (caseId: string, runId: string) => ["investigation", caseId, runId];

export const getInvestigationCapabilities = async () => {
  const capabilities = (
    await http.get<{
      enabled: boolean;
      configured: boolean;
      syntheticOnly: boolean;
    }>("/api/investigations/capabilities")
  ).data;
  if (
    !capabilities ||
    typeof capabilities.enabled !== "boolean" ||
    typeof capabilities.configured !== "boolean" ||
    capabilities.syntheticOnly !== true
  )
    throw new Error("Invalid investigation availability response");
  return capabilities;
};

export const getLatestInvestigation = async (caseId: string) => {
  const { data } = await http.get<{ run: InvestigationRun | null }>(
    path(caseId),
  );
  if (!data || !("run" in data))
    throw new Error("Invalid investigation response");
  return data.run === null ? null : checkedRun(data.run, caseId);
};

export const useInvestigationCapabilities = () =>
  useQuery({
    queryKey: ["investigation-capabilities"],
    queryFn: getInvestigationCapabilities,
    retry: false,
  });

export const useLatestInvestigation = (caseId: string, enabled: boolean) =>
  useQuery({
    queryKey: ["latest-investigation", caseId],
    queryFn: () => getLatestInvestigation(caseId),
    enabled: Boolean(caseId && enabled),
    retry: false,
  });

const checkedRun = (run: InvestigationRun, caseId: string, runId?: string) => {
  if (!investigationRunSchema.isValidSync(run, { strict: true }))
    throw new Error("Invalid investigation response");
  if (run.caseId !== caseId || !run.id || (runId && run.id !== runId))
    throw new Error("Investigation response does not match this case and run");
  return run;
};

export interface StartInvestigation {
  caseId: string;
  requestKey: string;
}

export interface RetryInvestigation
  extends StartInvestigation, InvestigationRetry {
  runId: string;
}

export const startInvestigation = async ({
  caseId,
  requestKey,
}: StartInvestigation) => {
  const { data } = await http.post<InvestigationRun>(
    path(caseId),
    {},
    {
      headers: { "Idempotency-Key": requestKey },
    },
  );
  return checkedRun(data, caseId);
};

export const getInvestigation = async (
  caseId: string,
  runId: string,
  signal?: AbortSignal,
) => {
  const { data } = await http.get<InvestigationRun>(
    `${path(caseId)}/${encodeURIComponent(runId)}`,
    { signal },
  );
  return checkedRun(data, caseId, runId);
};

export const retryInvestigation = async ({
  caseId,
  runId,
  requestKey,
  agent,
  failedAttemptId,
}: RetryInvestigation) => {
  const { data } = await http.post<InvestigationRun>(
    `${path(caseId)}/${encodeURIComponent(runId)}/retry`,
    {
      agent,
      failedAttemptId,
    },
    { headers: { "Idempotency-Key": requestKey } },
  );
  return checkedRun(data, caseId, runId);
};

export const investigationIsRunning = (run: InvestigationRun) =>
  Object.values(run.agents).some(
    (agent) => agent.status === "queued" || agent.status === "running",
  );

export const useInvestigation = (caseId: string, runId: string) =>
  useQuery({
    queryKey: key(caseId, runId),
    queryFn: ({ signal }) => getInvestigation(caseId, runId, signal),
    enabled: Boolean(caseId && runId),
    refetchInterval: (query) =>
      query.state.data && investigationIsRunning(query.state.data)
        ? 2000
        : false,
    retry: false,
  });

export const useStartInvestigation = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: startInvestigation,
    retry: false,
    onSuccess: (run) => {
      client.setQueryData(key(run.caseId, run.id), run);
      client.setQueryData(["latest-investigation", run.caseId], run);
    },
  });
};

export const useRetryInvestigation = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: retryInvestigation,
    retry: false,
    onMutate: async ({ caseId, runId }) => {
      await client.cancelQueries({ queryKey: key(caseId, runId) });
    },
    onSuccess: async (run) => {
      await client.cancelQueries({ queryKey: key(run.caseId, run.id) });
      client.setQueryData(key(run.caseId, run.id), run);
      client.setQueryData(["latest-investigation", run.caseId], run);
    },
  });
};
