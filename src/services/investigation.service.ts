import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { http } from "@src/interceptor/interceptor";
import type {
  InvestigationRetry,
  InvestigationRun,
} from "@src/models/investigation.model";

const path = (caseId: string) =>
  `/api/cases/${encodeURIComponent(caseId)}/investigations`;
const key = (caseId: string, runId: string) => ["investigation", caseId, runId];

const checkedRun = (run: InvestigationRun, caseId: string, runId?: string) => {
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
    onSuccess: (run) => {
      client.setQueryData(key(run.caseId, run.id), run);
    },
  });
};
