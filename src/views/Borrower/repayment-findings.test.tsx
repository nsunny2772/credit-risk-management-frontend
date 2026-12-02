import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";

import type { AgentAttempt } from "@src/models/investigation.model";
import { http } from "@src/interceptor/interceptor";
import { savedAssessment } from "@src/tests/assessment.fixture";
import { RepaymentFindings } from "./RepaymentFindings";

const fixture = () => {
  const data = structuredClone(savedAssessment.inputs);
  data.evidence.transfers.push({
    id: "T-24000",
    accountId: "A-2084",
    amountPaise: "2400000",
    receivedOn: "2026-08-28",
    reference: "SYN-UTR-24000",
    status: "unallocated",
    sourceRef: "synthetic:T-24000",
  });
  const attempt: AgentAttempt = {
    id: "attempt-1",
    agent: "repayment",
    status: "completed",
    model: "test-model",
    startedAt: "2026-09-04T00:00:00Z",
    completedAt: "2026-09-04T00:01:00Z",
    toolCalls: 3,
    error: null,
    findings: [
      {
        id: "f-1",
        summary: "Transfer requires allocation verification",
        conclusion: "needs_verification",
        citations: [
          {
            kind: "record",
            collection: "transfers",
            recordId: "T-24000",
            sourceRef: "synthetic:T-24000",
          },
        ],
        openQuestions: ["Which instalment does this transfer belong to?"],
      },
    ],
  };
  return { data, attempt };
};

const renderCard = (props: Parameters<typeof RepaymentFindings>[0]) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <RepaymentFindings {...props} />
    </QueryClientProvider>,
  );
};

afterEach(() => vi.restoreAllMocks());

it("shows an honest empty state before the agent runs", () => {
  renderCard({ data: fixture().data });
  expect(screen.getByText("Not started")).toBeInTheDocument();
  expect(screen.getByText("No repayment findings yet")).toBeInTheDocument();
  expect(
    screen.queryByText("Transfer requires allocation verification"),
  ).not.toBeInTheDocument();
});

it("opens the cited transfer from the investigation snapshot with its ledger warning", async () => {
  renderCard(fixture());
  expect(screen.getByText("Needs verification")).toBeInTheDocument();
  expect(
    screen.getByText("Which instalment does this transfer belong to?"),
  ).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "View T-24000" }));
  expect(await screen.findByText("Supporting record")).toBeInTheDocument();
  expect(screen.getByText("Verified repayment ledger")).toBeInTheDocument();
  expect(screen.getAllByText("SYN-UTR-24000").length).toBeGreaterThan(0);
});

it("does not open a foreign or modified source reference", () => {
  const props = fixture();
  const citation = props.attempt.findings[0]!.citations[0]!;
  if (citation.kind === "record") citation.sourceRef = "foreign-source";
  renderCard(props);
  expect(
    screen.getByRole("button", { name: /evidence unavailable/ }),
  ).toBeDisabled();
});

it("supports retry of the failed repayment attempt while retaining existing findings", async () => {
  const props = fixture();
  props.attempt.status = "failed";
  props.attempt.error = {
    code: "TIMEOUT",
    message: "The lookup timed out",
    retryable: true,
  };
  const retry = vi.fn();
  renderCard({ ...props, onRetry: retry });
  expect(
    screen.getByText("Transfer requires allocation verification"),
  ).toBeInTheDocument();
  await userEvent.click(
    screen.getByRole("button", { name: "Retry repayment agent" }),
  );
  expect(retry).toHaveBeenCalledOnce();
});

it("requires exact policy version and content hash before displaying a passage", async () => {
  const props = fixture();
  const policy = props.data.policy;
  props.attempt.findings[0]!.citations = [
    {
      kind: "policy",
      policyVersionId: policy.id,
      version: policy.version,
      clauseRef: policy.clauseRef,
      contentSha256: "different-hash",
    },
  ];
  vi.spyOn(http, "get").mockResolvedValue({ data: { policies: [policy] } });
  renderCard(props);
  await userEvent.click(
    screen.getByRole("button", { name: /View source clause/ }),
  );
  expect(
    await screen.findByText("Unable to load the exact cited policy version"),
  ).toBeInTheDocument();
  expect(screen.queryByText(policy.passage)).not.toBeInTheDocument();
});
