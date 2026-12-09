import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";

import {
  documentApi,
  type UploadedDocument,
} from "@src/services/document-upload.service";
import { DocumentUploads } from "@src/views/Underwriting/DocumentUploads";

const document: UploadedDocument = {
  id: "doc-1",
  type: "policy",
  applicationId: null,
  documentType: "policy",
  title: "SME policy",
  policyKey: "SME",
  policyVersion: "v1",
  productCode: "SME",
  fileName: "policy.pdf",
  mediaType: "application/pdf",
  byteSize: 100,
  sha256: "a".repeat(64),
  status: "UPLOADED",
  createdAt: "2026-12-09T10:00:00Z",
  storedAt: "2026-12-09T10:01:00Z",
  processingStatus: "not_started",
};
const show = (role = "owner") =>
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
      <DocumentUploads
        subject="user-a"
        organizationId="bank-a"
        role={role}
        type="policy"
      />
    </QueryClientProvider>,
  );
afterEach(() => vi.restoreAllMocks());
it("disables uploads honestly when private storage is not configured", async () => {
  vi.spyOn(documentApi, "capabilities").mockResolvedValue({
    storage: "not_configured",
    maxBytes: 20971520,
    policyFormats: ["application/pdf"],
    borrowerFormats: [],
  });
  vi.spyOn(documentApi, "list").mockResolvedValue({
    attachments: [],
    nextCursor: null,
  });
  show();
  expect(
    await screen.findByText("Document uploads are not configured yet"),
  ).toBeInTheDocument();
  expect(screen.getByLabelText("Choose policy document")).toBeDisabled();
  expect(
    screen.getByRole("button", { name: "Upload original" }),
  ).toBeDisabled();
});
it("preserves read-only access and keeps stored originals unprocessed rather than approved", async () => {
  vi.spyOn(documentApi, "capabilities").mockResolvedValue({
    storage: "configured",
    maxBytes: 20971520,
    policyFormats: ["application/pdf"],
    borrowerFormats: [],
  });
  vi.spyOn(documentApi, "list").mockResolvedValue({
    attachments: [document],
    nextCursor: null,
  });
  vi.spyOn(documentApi, "download").mockResolvedValue({
    url: "https://example.test/temporary-signed-link",
    expiresAt: new Date(Date.now() + 60000).toISOString(),
  });
  show("viewer");
  expect(await screen.findByText("Original stored")).toBeInTheDocument();
  expect(screen.getByText("Unprocessed · unverified")).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Upload original" }),
  ).not.toBeInTheDocument();
  await userEvent.click(
    screen.getByRole("button", { name: "Get download link" }),
  );
  expect(
    await screen.findByRole("link", {
      name: "Download original · expires shortly",
    }),
  ).toHaveAttribute("rel", "noopener noreferrer");
  expect(documentApi.download).toHaveBeenCalledWith("bank-a", "doc-1");
});
