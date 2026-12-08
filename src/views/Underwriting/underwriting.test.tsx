import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";

import { underwritingApi } from "@src/services/underwriting.service";
import { UnderwritingWorkspace } from "@src/views/Underwriting";

const show = () =>
  render(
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
      <UnderwritingWorkspace subject="signed-in-user" />
    </QueryClientProvider>,
  );
afterEach(() => vi.restoreAllMocks());
it("does not fetch applications before an organization is selected", async () => {
  vi.spyOn(underwritingApi, "organizations").mockResolvedValue([
    { id: "a", name: "Bank A", role: "viewer" },
  ]);
  const applications = vi
    .spyOn(underwritingApi, "applications")
    .mockResolvedValue({ applications: [], nextCursor: null });
  show();
  expect(
    await screen.findByText("Select an organization to view its applications"),
  ).toBeInTheDocument();
  expect(applications).not.toHaveBeenCalled();
});
it("shows organization onboarding without inventing sample applications", async () => {
  vi.spyOn(underwritingApi, "organizations").mockResolvedValue([]);
  show();
  expect(
    await screen.findByRole("button", { name: "Create organization" }),
  ).toBeInTheDocument();
  expect(screen.queryByText("B-2084")).not.toBeInTheDocument();
});
it("shows four planned investigations and an unconfigured score instead of a lending recommendation", async () => {
  vi.spyOn(underwritingApi, "organizations").mockResolvedValue([
    { id: "a", name: "Bank A", role: "viewer" },
  ]);
  const application = {
    id: "loan-a",
    organizationId: "a",
    borrowerName: "Synthetic Borrower",
    borrowerType: "company",
    productCode: "SME",
    requestedAmountPaise: "10000000",
    termMonths: 24,
    purpose: "Equipment",
    currency: "INR" as const,
    status: "draft",
    createdAt: "2026-12-08T10:00:00Z",
  };
  vi.spyOn(underwritingApi, "applications").mockResolvedValue({
    applications: [application],
    nextCursor: null,
  });
  vi.spyOn(underwritingApi, "application").mockResolvedValue({
    application,
    score: {
      status: "not_configured",
      value: null,
      reason: "No approved organization scoring methodology",
    },
    eligibility: { status: "not_evaluated", recommendation: null },
    agents: [
      { id: "cash_flow", name: "Cash Flow Analysis", status: "not_configured" },
      {
        id: "credit_history",
        name: "Credit History Analysis",
        status: "not_configured",
      },
      {
        id: "debt_capacity",
        name: "Debt and Repayment Capacity",
        status: "not_configured",
      },
      {
        id: "policy_compliance",
        name: "Policy Compliance",
        status: "not_configured",
      },
    ],
    limitations: [
      "Financial documents and verified metrics are required before assessment",
    ],
  });
  show();
  await userEvent.click(
    await screen.findByRole("combobox", { name: "Organization" }),
  );
  await userEvent.click(await screen.findByText("Bank A"));
  await userEvent.click(
    await screen.findByRole("button", { name: "Synthetic Borrower" }),
  );
  expect(await screen.findByText("Not configured")).toBeInTheDocument();
  expect(screen.getAllByText("Awaiting workflow setup")).toHaveLength(4);
  expect(
    screen.queryByRole("button", { name: "New application" }),
  ).not.toBeInTheDocument();
  await waitFor(() =>
    expect(underwritingApi.application).toHaveBeenCalledWith("a", "loan-a"),
  );
});
