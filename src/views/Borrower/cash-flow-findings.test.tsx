import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

import type { AgentAttempt } from "@src/models/investigation.model";
import { savedAssessment } from "@src/tests/assessment.fixture";
import { CashFlowFindings } from "./CashFlowFindings";
import { RepaymentFindings } from "./RepaymentFindings";

const fixture = () => {
  const data = structuredClone(savedAssessment.inputs);
  data.evidence.accounts.push({
    id: "A-2084",
    label: "Business account",
    maskedNumber: "1842",
    currency: "INR",
  });
  data.evidence.statements.push({
    id: "S-AUG",
    accountId: "A-2084",
    period: "2026-08-01",
    status: "missing",
    sourceRef: null,
    verifiedAt: null,
  });
  const attempt: AgentAttempt = {
    id: "cash-attempt",
    agent: "cash_flow",
    status: "completed",
    model: "test-model",
    startedAt: null,
    completedAt: null,
    error: null,
    toolCalls: 2,
    findings: [
      {
        id: "cash_flow-1",
        summary: "One statement month is missing",
        conclusion: "needs_verification",
        citations: [
          {
            kind: "record",
            collection: "statements",
            recordId: "S-AUG",
            sourceRef: null,
          },
        ],
        openQuestions: ["Can the August statement be verified?"],
      },
    ],
  };
  return { data, attempt };
};

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
  >
    {children}
  </QueryClientProvider>
);

it("shows the cited account and missing period without inventing bank thresholds", () => {
  render(<CashFlowFindings {...fixture()} />, { wrapper });
  expect(screen.getByText("Business account · 1842")).toBeInTheDocument();
  expect(screen.getByText("August 2026")).toBeInTheDocument();
  expect(screen.getByText("Missing")).toBeInTheDocument();
  expect(
    screen.getByText(/Axis-specific checks remain Not configured/),
  ).toBeInTheDocument();
  expect(screen.getByText(/unknown, not zero/)).toBeInTheDocument();
});

it("opens missing statement coverage even when there is no uploaded source document", async () => {
  render(<CashFlowFindings {...fixture()} />, { wrapper });
  await userEvent.click(screen.getByRole("button", { name: "View S-AUG" }));
  expect(await screen.findByText("Supporting record")).toBeInTheDocument();
  expect(screen.getAllByText("August 2026").length).toBeGreaterThan(0);
  expect(screen.getAllByText("Not available").length).toBeGreaterThan(0);
});

it("keeps repayment results visible while retrying only the failed cash-flow agent", async () => {
  const props = fixture();
  props.attempt.status = "failed";
  props.attempt.error = {
    code: "TIMEOUT",
    message: "Coverage lookup timed out",
    retryable: true,
  };
  const repayment: AgentAttempt = {
    ...props.attempt,
    agent: "repayment",
    status: "completed",
    error: null,
    findings: [
      { ...props.attempt.findings[0]!, summary: "Repayment finding retained" },
    ],
  };
  const retry = vi.fn();
  render(
    <>
      <RepaymentFindings data={props.data} attempt={repayment} />
      <CashFlowFindings {...props} onRetry={retry} />
    </>,
    { wrapper },
  );
  await userEvent.click(
    screen.getByRole("button", { name: "Retry cash-flow agent" }),
  );
  expect(retry).toHaveBeenCalledOnce();
  expect(screen.getByText("Repayment finding retained")).toBeInTheDocument();
  expect(
    screen.getByText("One statement month is missing"),
  ).toBeInTheDocument();
});

it("displays inconclusive findings and open questions without presenting a risk decision", () => {
  const props = fixture();
  props.attempt.findings[0]!.conclusion = "inconclusive";
  props.attempt.findings[0]!.citations = [];
  render(<CashFlowFindings {...props} />, { wrapper });
  expect(screen.getByText("Inconclusive")).toBeInTheDocument();
  expect(
    screen.getByText("Can the August statement be verified?"),
  ).toBeInTheDocument();
  expect(screen.queryByText("Criterion met")).not.toBeInTheDocument();
});

it("shows independent progress before cash-flow findings exist", () => {
  const props = fixture();
  props.attempt.status = "running";
  props.attempt.findings = [];
  render(<CashFlowFindings {...props} />, { wrapper });
  expect(screen.getByText("Checking cash-flow evidence")).toBeInTheDocument();
  expect(
    screen.queryByText("One statement month is missing"),
  ).not.toBeInTheDocument();
});
