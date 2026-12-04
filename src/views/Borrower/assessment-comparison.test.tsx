import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";

import { savedAssessment } from "@src/tests/assessment.fixture";
import { AssessmentComparison } from "./AssessmentComparison";

const earlier = structuredClone(savedAssessment);
earlier.results.observations = [
  {
    statementId: "S-2026-08",
    accountId: "A-2084",
    period: "2026-08-01",
    status: "pending_verification",
    inflowPaise: null,
    outflowPaise: null,
    inflowChangePercent: null,
    evidenceRefs: ["statement-period:S-2026-08"],
  },
];
earlier.inputs.evidence.transactions = [
  {
    id: "old-row",
    statementId: "S-2026-07",
    bookedOn: "2026-07-10",
    amountPaise: "10000",
    description: "Earlier preserved transaction",
    sourceRef: "synthetic:earlier",
  },
];
const latest = structuredClone(earlier);
latest.id = "22222222-2222-4222-8222-222222222222";
latest.assessedAt = "2026-12-04T10:00:00Z";
latest.inputs.evidenceRecordedAt = "2026-12-04T09:59:59Z";
latest.results.observations = [
  {
    ...earlier.results.observations[0]!,
    status: "verified",
    inflowPaise: "11000000",
    outflowPaise: "8500000",
    inflowChangePercent: "-8.33",
  },
];
latest.inputs.evidence.transactions = [
  ...earlier.inputs.evidence.transactions,
  {
    id: "verified-row",
    statementId: "S-2026-08",
    bookedOn: "2026-08-10",
    amountPaise: "8600000",
    description: "Verified later evidence",
    sourceRef: "synthetic:test",
  },
];

it("shows coverage and cash-flow changes while retaining the unchanged overdue result", () => {
  render(<AssessmentComparison assessments={[latest, earlier]} />);
  expect(screen.getByText("pending verification")).toBeInTheDocument();
  expect(screen.getByText("verified")).toBeInTheDocument();
  expect(screen.getByText("₹1,10,000.00")).toBeInTheDocument();
  expect(screen.getByText("-8.33%")).toBeInTheDocument();
  expect(screen.getByText("Overdue result unchanged")).toBeInTheDocument();
  expect(screen.getByText("Not configured")).toBeInTheDocument();
  expect(screen.getAllByText("Unknown").length).toBeGreaterThan(0);
});

it("opens the earlier saved evidence without substituting newly verified records", async () => {
  render(<AssessmentComparison assessments={[latest, earlier]} />);
  await userEvent.click(
    screen.getByRole("button", { name: "View earlier evidence" }),
  );
  await userEvent.click(screen.getByRole("tab", { name: "Transactions" }));
  expect(screen.getByText("Earlier preserved transaction")).toBeInTheDocument();
  expect(screen.queryByText("Verified later evidence")).not.toBeInTheDocument();
  expect(
    screen.getByText("Evidence preserved with the selected run"),
  ).toBeInTheDocument();
});

it("explains how to produce a comparison when only one assessment exists", () => {
  render(<AssessmentComparison assessments={[earlier]} />);
  expect(
    screen.getByText(
      "Run an assessment before verification, then rerun after verification to compare saved results.",
    ),
  ).toBeInTheDocument();
});
