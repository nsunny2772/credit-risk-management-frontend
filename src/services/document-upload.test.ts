import axios from "axios";
import { afterEach, expect, it, vi } from "vitest";

import { documentApi } from "@src/services/document-upload.service";
import { underwritingHttp } from "@src/services/underwriting.service";

afterEach(() => vi.restoreAllMocks());
it("uploads bytes directly without the authenticated API client, then confirms only after success", async () => {
  const put = vi.spyOn(axios, "put").mockResolvedValue({ status: 200 });
  const complete = vi
    .spyOn(underwritingHttp, "post")
    .mockResolvedValue({ data: { status: "UPLOADED" } });
  const apiPut = vi.spyOn(underwritingHttp, "put");
  const file = new File(["fixture"], "policy.pdf", { type: "application/pdf" });
  await documentApi.upload("bank", "document", file, vi.fn(), {
    url: "https://s3.example.test/signed",
    headers: { "Content-Type": "application/pdf", "If-None-Match": "*" },
  });
  expect(put).toHaveBeenCalledWith(
    "https://s3.example.test/signed",
    file,
    expect.objectContaining({
      withCredentials: false,
      headers: { "Content-Type": "application/pdf", "If-None-Match": "*" },
    }),
  );
  expect(apiPut).not.toHaveBeenCalled();
  expect(complete).toHaveBeenCalledWith(
    "/organizations/bank/documents/document/complete",
  );
});
it("does not confirm failed or expired S3 uploads and hides signed URL errors", async () => {
  vi.spyOn(axios, "put").mockRejectedValue(
    new Error("https://s3.example.test/?secret-signature"),
  );
  const complete = vi.spyOn(underwritingHttp, "post");
  await expect(
    documentApi.upload("bank", "document", new File(["x"], "x.pdf"), vi.fn(), {
      url: "https://s3.example.test/signed",
      headers: {},
    }),
  ).rejects.toThrow("Direct storage upload failed or expired");
  expect(complete).not.toHaveBeenCalled();
});
