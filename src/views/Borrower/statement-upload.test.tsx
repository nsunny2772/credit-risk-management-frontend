import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { http } from "@src/interceptor/interceptor";
import { StatementUpload } from "./StatementUpload";

const document = {
  id: "doc-1",
  caseId: "C-2084",
  requestId: "request-1",
  sha256: "a".repeat(64),
  width: 1654,
  height: 2339,
  createdAt: "2026-12-04T00:00:00Z",
};
const show = (readOnly = false) =>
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
      <StatementUpload
        caseId="C-2084"
        requestId="request-1"
        readOnly={readOnly}
      />
    </QueryClientProvider>,
  );
beforeEach(() => {
  const OriginalURL = URL;
  vi.stubGlobal(
    "URL",
    Object.assign(class extends OriginalURL {}, {
      createObjectURL: vi.fn(() => "blob:test-statement"),
      revokeObjectURL: vi.fn(),
    }),
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("uploads the selected PNG as raw bytes and fetches the saved original as a blob", async () => {
  let saved = false;
  const get = vi
    .spyOn(http, "get")
    .mockImplementation(async (path) =>
      path.endsWith("/extractions")
        ? { data: { extractions: [] } }
        : path.endsWith("/verifications")
          ? { data: { verifications: [] } }
          : path.endsWith("/content")
            ? { data: new Blob(["test"], { type: "image/png" }) }
            : { data: { documents: saved ? [document] : [] } },
    );
  const post = vi.spyOn(http, "post").mockImplementation(async () => {
    saved = true;
    return { data: document };
  });
  const view = show();
  await userEvent.click(
    screen.getByRole("button", { name: "Upload or view statement" }),
  );
  const file = new File(["test PNG"], "synthetic.png", { type: "image/png" });
  await userEvent.upload(
    screen.getByLabelText("Choose synthetic statement PNG"),
    file,
  );
  await userEvent.click(
    screen.getByRole("button", { name: "Upload for verification" }),
  );
  expect(
    await screen.findByText(
      "Original statement saved; verification is pending",
    ),
  ).toBeInTheDocument();
  await waitFor(() =>
    expect(get).toHaveBeenCalledWith(
      "/api/cases/C-2084/documents/doc-1/content",
      expect.objectContaining({ responseType: "blob" }),
    ),
  );
  expect(post).toHaveBeenCalledWith(
    "/api/cases/C-2084/evidence-requests/request-1/documents",
    file,
    {
      headers: {
        "Content-Type": "image/png",
        "Idempotency-Key": expect.any(String),
      },
    },
  );
  expect(
    await screen.findByRole("img", { name: "Original statement page 1" }),
  ).toHaveAttribute("src", "blob:test-statement");
  view.unmount();
  expect(URL.revokeObjectURL).toHaveBeenCalled();
});

it("retains file and request key across an unconfirmed upload failure", async () => {
  vi.spyOn(http, "get").mockResolvedValue({ data: { documents: [] } });
  const post = vi
    .spyOn(http, "post")
    .mockRejectedValue(new Error("test upload failure"));
  show();
  await userEvent.click(
    screen.getByRole("button", { name: "Upload or view statement" }),
  );
  await userEvent.upload(
    screen.getByLabelText("Choose synthetic statement PNG"),
    new File(["PNG"], "demo.png", { type: "image/png" }),
  );
  await userEvent.click(
    screen.getByRole("button", { name: "Upload for verification" }),
  );
  expect(
    await screen.findByText("Statement upload failed"),
  ).toBeInTheDocument();
  await userEvent.click(
    screen.getByRole("button", { name: "Upload for verification" }),
  );
  await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
  expect(post.mock.calls[0]?.[2]).toEqual(post.mock.calls[1]?.[2]);
});

it("rejects an oversized PNG before making an upload request", async () => {
  vi.spyOn(http, "get").mockResolvedValue({ data: { documents: [] } });
  const post = vi.spyOn(http, "post");
  show();
  await userEvent.click(
    screen.getByRole("button", { name: "Upload or view statement" }),
  );
  await userEvent.upload(
    screen.getByLabelText("Choose synthetic statement PNG"),
    new File([new Uint8Array(3145729)], "large.png", { type: "image/png" }),
  );
  expect(
    await screen.findByText("Choose one PNG statement image up to 3 MB."),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Upload for verification" }),
  ).not.toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
});

it("keeps a fulfilled request source read-only even when extraction APIs are available", async () => {
  vi.spyOn(http, "get").mockImplementation(async (path) => {
    if (path.endsWith("/content"))
      return { data: new Blob(["synthetic"], { type: "image/png" }) };
    if (path.endsWith("/extractions")) return { data: { extractions: [] } };
    if (path.endsWith("/verifications")) return { data: { verifications: [] } };
    return { data: { documents: [document] } };
  });
  const post = vi.spyOn(http, "post");
  show(true);
  await userEvent.click(
    screen.getByRole("button", { name: "View verified statement" }),
  );
  expect(
    screen.queryByLabelText("Choose synthetic statement PNG"),
  ).not.toBeInTheDocument();
  await userEvent.click(
    await screen.findByRole("button", { name: /View source uploaded/ }),
  );
  expect(
    await screen.findByRole("button", { name: "Extract statement locally" }),
  ).toBeDisabled();
  expect(post).not.toHaveBeenCalled();
});
