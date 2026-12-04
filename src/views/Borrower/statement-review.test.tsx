import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";

import { http } from "@src/interceptor/interceptor";
import type {
  ExtractedField,
  StatementExtraction,
} from "@src/models/statement-extraction.model";
import {
  statementMoneyToPaise,
  statementPaiseToMoney,
} from "@src/shared/utils/statement-money";
import { StatementReviewForm } from "./StatementReviewForm";

const field = (value: string): ExtractedField => ({
  value,
  regionIds: [0],
  confidence: 0.7,
  uncertain: true,
});
const extraction: StatementExtraction = {
  id: "extract-1",
  caseId: "C-2084",
  documentId: "doc-1",
  status: "succeeded",
  createdAt: "2026-12-04T00:00:00Z",
  completedAt: "2026-12-04T00:00:01Z",
  error: null,
  result: {
    engine: "test fixture",
    version: "test",
    regions: [
      {
        page: 1,
        text: "Synthetic component fixture",
        confidence: 0.7,
        box: [0, 0, 100, 20],
      },
    ],
    borrowerId: field("B-2084"),
    accountId: field("A-2084"),
    period: field("2026-08-01"),
    currency: field("INR"),
    openingPaise: field("4000000"),
    closingPaise: field("6500000"),
    transactions: [
      {
        row: 1,
        page: 1,
        bookedOn: field("2026-08-10"),
        description: field("Customer receipts"),
        amountPaise: field("8600000"),
      },
      {
        row: 2,
        page: 1,
        bookedOn: field("2026-08-20"),
        description: field("Supplier payment"),
        amountPaise: field("-8500000"),
      },
      {
        row: 3,
        page: 1,
        bookedOn: field("2026-08-28"),
        description: field("Transfer SYN-UTR-24000"),
        amountPaise: field("2400000"),
      },
    ],
    warnings: ["Test fixture needs review"],
  },
};
const show = (ready = true) => {
  const source = vi.fn();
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
      <StatementReviewForm
        caseId="C-2084"
        documentId="doc-1"
        extraction={extraction}
        ready={ready}
        verification={undefined}
        onSource={source}
      />
    </QueryClientProvider>,
  );
  return source;
};
afterEach(() => vi.restoreAllMocks());

it("uses exact integer paise, including negative fractional amounts", () => {
  expect(statementMoneyToPaise("-0.01")).toBe("-1");
  expect(statementMoneyToPaise("86000.00")).toBe("8600000");
  expect(statementPaiseToMoney("-1")).toBe("-0.01");
  expect(() => statementMoneyToPaise("1.001")).toThrow();
  expect(() => statementMoneyToPaise("1e6")).toThrow();
});

it("requires confirmation, supports source inspection and sends reviewed fields only", async () => {
  const post = vi
    .spyOn(http, "post")
    .mockResolvedValue({ data: { id: "verified-1" } });
  const source = show();
  expect(screen.getAllByText("70% confidence").length).toBeGreaterThan(1);
  await userEvent.click(
    screen.getAllByRole("button", { name: "Show source" })[0]!,
  );
  expect(source).toHaveBeenCalledWith([0]);
  await userEvent.click(
    screen.getByRole("button", { name: "Verify statement" }),
  );
  expect(post).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("checkbox"));
  await userEvent.click(
    screen.getByRole("button", { name: "Verify statement" }),
  );
  await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  expect(post.mock.calls[0]?.[1]).toEqual(
    expect.objectContaining({
      extractionId: "extract-1",
      borrowerId: "B-2084",
      accountId: "A-2084",
      period: "2026-08-01",
      openingPaise: "4000000",
      closingPaise: "6500000",
      confirmed: true,
      transactions: expect.arrayContaining([
        expect.objectContaining({ amountPaise: "-8500000", page: 1, row: 2 }),
      ]),
    }),
  );
});

it("rejects a balance mismatch and retains verification keys after an unconfirmed failure", async () => {
  const post = vi
    .spyOn(http, "post")
    .mockRejectedValue(new Error("private diagnostic"));
  show();
  await userEvent.click(screen.getByRole("checkbox"));
  const closing = screen.getByLabelText("Closing balance (INR)");
  await userEvent.clear(closing);
  await userEvent.type(closing, "65001.00");
  await userEvent.click(
    screen.getByRole("button", { name: "Verify statement" }),
  );
  expect(
    await screen.findByText(
      "Opening balance and transactions must reconcile with the closing balance.",
    ),
  ).toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
  await userEvent.clear(closing);
  await userEvent.type(closing, "65000.00");
  await userEvent.click(
    screen.getByRole("button", { name: "Verify statement" }),
  );
  expect(
    await screen.findByText(
      "Verification could not be saved. Check the reviewed fields and connection, then retry.",
    ),
  ).toBeInTheDocument();
  expect(screen.queryByText("private diagnostic")).not.toBeInTheDocument();
  await userEvent.click(
    screen.getByRole("button", { name: "Verify statement" }),
  );
  await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
  expect(post.mock.calls[0]?.[2]).toEqual(post.mock.calls[1]?.[2]);
});

it("keeps verification disabled until the server verification service and original are available", () => {
  show(false);
  expect(
    screen.getByRole("button", { name: "Verify statement" }),
  ).toBeDisabled();
});
