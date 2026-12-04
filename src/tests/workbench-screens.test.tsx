import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";

import { http } from "@src/interceptor/interceptor";
import type { InvestigationRun } from "@src/models/investigation.model";
import { savedAssessment } from "@src/tests/assessment.fixture";
import { ActivityLog } from "@src/views/Audit/ActivityLog";
import { Portfolio } from "@src/views/Portfolio";
import { Policies } from "@src/views/Policies";
import { ReviewQueue } from "@src/views/ReviewQueue";

const show = (element: React.ReactNode) =>
  render(
    <MemoryRouter>
      <QueryClientProvider
        client={
          new QueryClient({
            defaultOptions: {
              queries: { retry: false },
              mutations: { retry: false },
            },
          })
        }
      >
        {element}
      </QueryClientProvider>
    </MemoryRouter>,
  );
afterEach(() => vi.restoreAllMocks());

it("shows server-owned portfolio flags and the latest saved criterion result", async () => {
  vi.spyOn(http, "get").mockResolvedValue({
    data: {
      borrowers: [
        {
          ...savedAssessment.inputs.borrower,
          overduePaise: "2400000",
          daysOverdue: 96,
          missingStatementMonths: 1,
          openCaseCount: 1,
          openRequestCount: 1,
          lastAssessmentId: savedAssessment.id,
          lastAssessmentStatus: "criterion_met",
        },
      ],
    },
  });
  show(<Portfolio />);
  expect(
    await screen.findByText("1 month awaiting evidence"),
  ).toBeInTheDocument();
  expect(screen.getByText("₹24,000.00")).toBeInTheDocument();
  expect(screen.getByText("Criterion met")).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Open workspace →" }),
  ).toHaveAttribute("href", "/borrowers/B-2084");
});

it("keeps fulfilled requests in history while the transfer still needs separate review", async () => {
  vi.spyOn(http, "get").mockResolvedValue({
    data: {
      cases: [
        {
          id: "C-2084",
          borrowerId: "B-2084",
          borrowerName: "Synthetic borrower",
          title: "Investigate overdue instalment",
          status: "open",
          createdAt: "2026-09-04T00:00:00Z",
          openRequestCount: 0,
          unallocatedTransferCount: 1,
        },
      ],
      requests: [
        {
          id: "request-1",
          caseId: "C-2084",
          borrowerId: "B-2084",
          statementId: "S-2026-08",
          accountId: "A-2084",
          period: "2026-08-01",
          status: "fulfilled",
          createdAt: "2026-12-04T00:00:00Z",
          fulfilledAt: "2026-12-04T00:01:00Z",
          documentCount: 1,
        },
      ],
    },
  });
  show(<ReviewQueue />);
  expect(
    await screen.findByText("1 needs allocation review"),
  ).toBeInTheDocument();
  expect(screen.getByText("No open statement requests")).toBeInTheDocument();
  await userEvent.click(
    screen.getByRole("combobox", { name: "Request status filter" }),
  );
  await userEvent.click(await screen.findByText("All requests"));
  expect(await screen.findByText("Verified / fulfilled")).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Open evidence review" }),
  ).toHaveAttribute("href", "/borrowers/B-2084?tab=evidence");
});

it("distinguishes configured checks from reference-only policy sources", async () => {
  const policy = savedAssessment.inputs.policy;
  vi.spyOn(http, "get").mockImplementation(async (path) =>
    path === "/api/policies/configuration"
      ? {
          data: {
            checks: [
              {
                id: "rbi",
                name: "RBI term-loan overdue criterion",
                status: "configured",
                policyVersionId: policy.id,
                assessmentDate: "2026-09-04",
                description: "Dated synthetic criterion",
              },
              {
                id: "axis",
                name: "Axis-specific cash-flow thresholds",
                status: "not_configured",
                policyVersionId: null,
                assessmentDate: null,
                description: "No approved threshold",
              },
            ],
          },
        }
      : { data: { policies: [policy] } },
  );
  show(<Policies />);
  expect(
    await screen.findByText("Configured for 2026-09-04"),
  ).toBeInTheDocument();
  expect(screen.getByText("Not configured")).toBeInTheDocument();
  expect(
    screen.queryByText("Source verified · Rule pending"),
  ).not.toBeInTheDocument();
  await userEvent.click(
    await screen.findByRole("button", { name: "View source clause" }),
  );
  expect(await screen.findByText(policy.passage)).toBeInTheDocument();
});

it("opens the exact recorded agent snapshot instead of requesting the current investigation", async () => {
  const inputs = structuredClone(savedAssessment.inputs);
  inputs.evidence.transfers = [
    {
      id: "T-24000",
      accountId: "A-2084",
      amountPaise: "2400000",
      receivedOn: "2026-08-28",
      reference: "SYN-UTR-24000",
      status: "unallocated",
      sourceRef: "synthetic:transfer",
    },
  ];
  const run: InvestigationRun = {
    id: "run-original",
    caseId: "C-2084",
    createdAt: "2026-12-04T00:00:00Z",
    completedAt: null,
    followUp: null,
    inputs,
    agents: {
      repayment: {
        id: "repay-1",
        agent: "repayment",
        model: "test",
        status: "completed",
        startedAt: null,
        completedAt: "2026-12-04T00:00:01Z",
        toolCalls: 1,
        error: null,
        findings: [
          {
            id: "finding-original",
            summary: "Original recorded transfer finding",
            conclusion: "needs_verification",
            openQuestions: ["Verify allocation"],
            citations: [
              {
                kind: "record",
                collection: "transfers",
                recordId: "T-24000",
                sourceRef: "synthetic:transfer",
              },
            ],
          },
        ],
      },
      cash_flow: {
        id: "cash-1",
        agent: "cash_flow",
        model: "test",
        status: "queued",
        startedAt: null,
        completedAt: null,
        toolCalls: 0,
        error: null,
        findings: [],
      },
    },
  };
  const get = vi.spyOn(http, "get").mockImplementation(async (path) =>
    path.endsWith("/investigation-events/7")
      ? { data: { run, recordedAt: "2026-12-04T00:00:01Z" } }
      : {
          data: {
            events: [
              {
                id: "investigation:7",
                kind: "investigation_agent_completed",
                caseId: "C-2084",
                borrowerId: "B-2084",
                recordId: "run-original",
                occurredAt: "2026-12-04T00:00:01Z",
                detail: { eventSequence: "7", agent: "repayment" },
              },
            ],
            limit: 200,
          },
        },
  );
  show(<ActivityLog caseId="C-2084" />);
  await userEvent.click(
    await screen.findByRole("button", { name: "Open recorded evidence" }),
  );
  expect(
    await screen.findByText("Original recorded transfer finding"),
  ).toBeInTheDocument();
  expect(screen.getByText("Recorded: Completed")).toBeInTheDocument();
  expect(
    screen.queryByText("Checking cash-flow evidence"),
  ).not.toBeInTheDocument();
  expect(get).toHaveBeenCalledWith("/api/cases/C-2084/investigation-events/7");
  expect(
    get.mock.calls.some(([path]) => path.includes("/investigations/")),
  ).toBe(false);
});
