import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

import { savedAssessment } from "@src/tests/assessment.fixture";
import { AssessmentPanel } from "./AssessmentPanel";

const mutate = vi.fn();
vi.mock("@src/services/assessment.service", () => ({
  useAssessments: () => ({
    data: [savedAssessment],
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useRunAssessment: () => ({ mutate, isPending: false, isError: false }),
}));

it("reuses the request key while a run has not been confirmed", async () => {
  render(<AssessmentPanel caseId="C-2084" />);
  await userEvent.click(
    screen.getByRole("button", { name: "Rerun assessment" }),
  );
  await userEvent.click(
    screen.getByRole("button", { name: "Rerun assessment" }),
  );
  expect(mutate).toHaveBeenCalledTimes(2);
  expect(mutate.mock.calls[0]![0]).toEqual(mutate.mock.calls[1]![0]);
  expect(mutate.mock.calls[0]![0].caseId).toBe("C-2084");
});
