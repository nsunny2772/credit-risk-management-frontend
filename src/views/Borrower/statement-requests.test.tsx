import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";

import { http } from "@src/interceptor/interceptor";
import type { BorrowerWorkspace } from "@src/models/borrower.model";
import type { EvidenceRequest } from "@src/services/evidence-request.service";
import { StatementRequests } from "./StatementRequests";

const data: Pick<BorrowerWorkspace, "reviewCase" | "evidence"> = {
  reviewCase: {
    id: "C-2084",
    borrowerId: "B-2084",
    title: "Synthetic review",
    status: "open",
    createdAt: "2026-09-04T00:00:00Z",
  },
  evidence: {
    accounts: [
      {
        id: "A-2084",
        label: "Operating account",
        maskedNumber: "1842",
        currency: "INR",
      },
    ],
    loans: [],
    instalments: [],
    repayments: [],
    transfers: [],
    transactions: [],
    statements: [
      {
        id: "S-2026-08",
        accountId: "A-2084",
        period: "2026-08-01",
        status: "missing",
        sourceRef: null,
        verifiedAt: null,
      },
    ],
  },
};
const saved: EvidenceRequest = {
  id: "request-1",
  caseId: "C-2084",
  statementId: "S-2026-08",
  status: "open",
  createdAt: "2026-12-03T00:00:00Z",
  fulfilledAt: null,
};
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
      <StatementRequests data={data} />
    </QueryClientProvider>,
  );
afterEach(() => vi.restoreAllMocks());

it("saves a request and reloads its persisted status without changing coverage", async () => {
  let requests: EvidenceRequest[] = [];
  vi.spyOn(http, "get").mockImplementation(async () => ({
    data: { requests },
  }));
  const post = vi.spyOn(http, "post").mockImplementation(async () => {
    requests = [saved];
    return { data: saved };
  });
  const view = show();
  const button = await screen.findByRole("button", {
    name: "Request August 2026 statement",
  });
  await waitFor(() => expect(button).toBeEnabled());
  await userEvent.click(button);
  expect(await screen.findByText("Statement requested")).toBeInTheDocument();
  expect(screen.getByText("missing")).toBeInTheDocument();
  expect(post).toHaveBeenCalledWith(
    "/api/cases/C-2084/evidence-requests",
    { statementId: "S-2026-08" },
    { headers: { "Idempotency-Key": expect.any(String) } },
  );
  view.unmount();
  show();
  expect(await screen.findByText("Statement requested")).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Request August 2026 statement" }),
  ).not.toBeInTheDocument();
});

it("retains the request key after failure so retry cannot duplicate the request", async () => {
  vi.spyOn(http, "get").mockResolvedValue({ data: { requests: [] } });
  const post = vi
    .spyOn(http, "post")
    .mockRejectedValue(new Error("test transport failure"));
  show();
  const button = await screen.findByRole("button", {
    name: "Request August 2026 statement",
  });
  await waitFor(() => expect(button).toBeEnabled());
  await userEvent.click(button);
  expect(
    await screen.findByText("Request could not be saved"),
  ).toBeInTheDocument();
  await userEvent.click(button);
  await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
  expect(post.mock.calls[0]?.[2]).toEqual(post.mock.calls[1]?.[2]);
});

it("disables requests when the server reports unavailable workflow access", async () => {
  vi.spyOn(http, "get").mockRejectedValue(new Error("disabled"));
  const post = vi.spyOn(http, "post");
  show();
  expect(
    await screen.findByText("Statement requests are unavailable"),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Request August 2026 statement" }),
  ).toBeDisabled();
  expect(post).not.toHaveBeenCalled();
});

it("keeps the original viewer available after a request is fulfilled", async () => {
  vi.spyOn(http, "get").mockResolvedValue({
    data: {
      requests: [
        { ...saved, status: "fulfilled", fulfilledAt: "2026-12-04T00:00:00Z" },
      ],
    },
  });
  show();
  expect(await screen.findByText("Statement verified")).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "View verified statement" }),
  ).toBeInTheDocument();
});
