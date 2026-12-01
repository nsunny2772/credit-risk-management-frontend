import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

import { savedAssessment } from "@src/tests/assessment.fixture";
import { AssessmentSummary } from "./AssessmentSummary";
import { CalculationDrawer } from "./CalculationDrawer";

it("shows a saved criterion result while keeping Axis thresholds unconfigured", () => {
  render(<AssessmentSummary assessment={savedAssessment} />);
  expect(screen.getByText("Criterion met")).toBeInTheDocument();
  expect(
    screen.getByText("Axis-specific checks: Not configured"),
  ).toBeInTheDocument();
  expect(screen.getByText(/96 days/)).toBeInTheDocument();
});

it("keeps the earlier result visible when a rerun fails", () => {
  render(
    <AssessmentSummary assessment={savedAssessment} failed onRun={vi.fn()} />,
  );
  expect(screen.getByText("Criterion met")).toBeInTheDocument();
  expect(
    screen.getByText("Unable to confirm the assessment"),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Rerun assessment" }),
  ).toBeEnabled();
});

it("opens calculation evidence by the saved record ID and displays the stored policy", async () => {
  const open = vi.fn();
  render(
    <CalculationDrawer
      assessment={savedAssessment}
      open
      onClose={vi.fn()}
      onEvidence={open}
    />,
  );
  await userEvent.click(screen.getByRole("button", { name: "Schedule" }));
  expect(open).toHaveBeenCalledWith("I-1");
  expect(
    screen.getByText(savedAssessment.inputs.policy.passage),
  ).toBeInTheDocument();
  expect(screen.getByText("fixture-v1")).toBeInTheDocument();
  expect(screen.getByText(/Exactly 90 days does not meet/)).toBeInTheDocument();
});

it("does not display an unavailable calculation as a zero overdue result", () => {
  const assessment = structuredClone(savedAssessment);
  assessment.results.status = "not_configured";
  assessment.results.overduePaise = "0";
  render(<AssessmentSummary assessment={assessment} />);
  expect(
    screen.getByText(/Review policy configuration and loan scope/),
  ).toBeInTheDocument();
  expect(screen.queryByText(/0 days/)).not.toBeInTheDocument();
});
