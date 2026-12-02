import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";

import { http } from "@src/interceptor/interceptor";
import type { BorrowerWorkspace } from "@src/models/borrower.model";
import type {
  AgentAttempt,
  InvestigationRun,
} from "@src/models/investigation.model";
import { savedAssessment } from "@src/tests/assessment.fixture";
import { InvestigationPanel } from "./InvestigationPanel";

const data: BorrowerWorkspace = {
  ...savedAssessment.inputs,
  reviewCase: {
    id: "C-2084",
    borrowerId: "B-2084",
    title: "Synthetic",
    status: "open",
    createdAt: "2026-09-04T00:00:00Z",
  },
  summary: {
    overduePaise: "2400000",
    daysOverdue: 96,
    missingStatementMonths: 1,
  },
  assessments: [],
  investigations: [],
  axisCheck: "not_configured",
};
const attempt = (agent: AgentAttempt["agent"]): AgentAttempt => ({
  id: `${agent}-attempt`,
  agent,
  status: "queued",
  model: "test",
  startedAt: null,
  completedAt: null,
  findings: [],
  error: null,
  toolCalls: 0,
});
const run = (): InvestigationRun => ({
  id: "run-1",
  caseId: "C-2084",
  createdAt: "2026-09-04T00:00:00Z",
  completedAt: null,
  inputs: savedAssessment.inputs,
  agents: { repayment: attempt("repayment"), cash_flow: attempt("cash_flow") },
  followUp: null,
});
const show = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <InvestigationPanel data={data} />
    </QueryClientProvider>,
  );
  return client;
};
afterEach(() => vi.restoreAllMocks());

it("keeps Run investigation disabled when model/demo access is unavailable", async () => {
  vi.spyOn(http, "get").mockResolvedValue({
    data: { enabled: false, configured: false, syntheticOnly: true },
  });
  const post = vi.spyOn(http, "post");
  show();
  expect(
    await screen.findByRole("button", { name: "Run investigation" }),
  ).toBeDisabled();
  expect(
    screen.getByText("Investigation access is unavailable"),
  ).toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
});

it("starts both cards, shows partial results and retries only the failed agent", async () => {
  let current: InvestigationRun | null = null;
  vi.spyOn(http, "get").mockImplementation(async (url) => {
    if (url === "/api/investigations/capabilities")
      return { data: { enabled: true, configured: true, syntheticOnly: true } };
    if (url === "/api/cases/C-2084/investigations")
      return { data: { run: current } };
    return { data: structuredClone(current) };
  });
  const post = vi.spyOn(http, "post").mockImplementation(async (url) => {
    if (url.endsWith("/retry")) {
      current!.agents.cash_flow = { ...attempt("cash_flow"), id: "cash-retry" };
    } else current = run();
    return { data: structuredClone(current) };
  });
  const client = show();
  await userEvent.click(
    await screen.findByRole("button", { name: "Run investigation" }),
  );
  expect(
    await screen.findByText("Checking repayment evidence"),
  ).toBeInTheDocument();
  expect(screen.getByText("Checking cash-flow evidence")).toBeInTheDocument();
  expect(post.mock.calls[0]![1]).toEqual({});
  current!.agents.repayment.status = "completed";
  current!.agents.repayment.findings = [
    {
      id: "f-1",
      summary: "Repayment evidence retained",
      conclusion: "observation",
      citations: [],
      openQuestions: [],
    },
  ];
  current!.agents.cash_flow.status = "failed";
  current!.agents.cash_flow.error = {
    code: "TIMEOUT",
    message: "Coverage timed out",
    retryable: true,
  };
  await act(async () => {
    await client.invalidateQueries({
      queryKey: ["investigation", "C-2084", "run-1"],
    });
  });
  expect(
    await screen.findByText("Repayment evidence retained"),
  ).toBeInTheDocument();
  await userEvent.click(
    screen.getByRole("button", { name: "Retry cash-flow agent" }),
  );
  await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
  expect(post.mock.calls[1]![0]).toBe(
    "/api/cases/C-2084/investigations/run-1/retry",
  );
  expect(post.mock.calls[1]![1]).toEqual({
    agent: "cash_flow",
    failedAttemptId: "cash_flow-attempt",
  });
  expect(screen.getByText("Repayment evidence retained")).toBeInTheDocument();
});

it("reuses the start idempotency key after an unconfirmed network response", async () => {
  vi.spyOn(http, "get").mockImplementation(async (url) => ({
    data:
      url === "/api/investigations/capabilities"
        ? { enabled: true, configured: true, syntheticOnly: true }
        : { run: null },
  }));
  const post = vi
    .spyOn(http, "post")
    .mockRejectedValue(new Error("connection lost"));
  show();
  await userEvent.click(
    await screen.findByRole("button", { name: "Run investigation" }),
  );
  expect(
    await screen.findByText("Unable to confirm the investigation request"),
  ).toBeInTheDocument();
  await userEvent.click(
    screen.getByRole("button", { name: "Run investigation" }),
  );
  await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
  expect(post.mock.calls[0]![2]?.headers?.["Idempotency-Key"]).toBe(
    post.mock.calls[1]![2]?.headers?.["Idempotency-Key"],
  );
});

it("retains saved findings when progress refresh fails", async () => {
  const saved = run();
  saved.agents.repayment.status = "completed";
  saved.agents.cash_flow.status = "completed";
  saved.agents.repayment.findings = [
    {
      id: "f-1",
      summary: "Saved repayment finding",
      conclusion: "observation",
      citations: [],
      openQuestions: [],
    },
  ];
  vi.spyOn(http, "get").mockImplementation(async (url) => {
    if (url === "/api/investigations/capabilities")
      return { data: { enabled: true, configured: true, syntheticOnly: true } };
    if (url === "/api/cases/C-2084/investigations")
      return { data: { run: saved } };
    throw new Error("refresh failed");
  });
  show();
  expect(
    await screen.findByText("Saved repayment finding"),
  ).toBeInTheDocument();
  expect(
    await screen.findByText("Investigation refresh failed"),
  ).toBeInTheDocument();
});
