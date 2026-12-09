import axios from "axios";

import { underwritingHttp } from "@src/services/underwriting.service";

export enum DocumentType {
  POLICY = "policy",
  BORROWER = "borrower",
}

export interface UploadedDocument {
  id: string;
  type: "policy" | "borrower";
  applicationId: string | null;
  documentType: string;
  title: string;
  policyKey: string | null;
  policyVersion: string | null;
  productCode: string | null;
  fileName: string;
  mediaType: string;
  byteSize: number;
  sha256: string;
  status: "UPLOAD_PENDING" | "UPLOADED";
  policyVersionId?: string | null;
  createdAt: string;
  storedAt: string | null;
  processingStatus: "not_started";
}
export interface NewDocument {
  type: "policy" | "borrower";
  applicationId?: string;
  documentType: string;
  title: string;
  policyKey?: string;
  policyVersion?: string;
  productCode?: string;
  fileName: string;
  mediaType: string;
  byteSize: number;
  sha256: string;
}
export const documentApi = {
  capabilities: async (organizationId: string) =>
    (
      await underwritingHttp.get<{
        storage: "configured" | "not_configured";
        maxBytes: number;
        policyFormats: string[];
        borrowerFormats: string[];
      }>(`/organizations/${organizationId}/documents/capabilities`)
    ).data,
  list: async (
    organizationId: string,
    type: string,
    applicationId?: string,
    after?: string,
  ) =>
    (
      await underwritingHttp.get<{
        attachments: UploadedDocument[];
        nextCursor: string | null;
      }>(`/organizations/${organizationId}/documents`, {
        params: { type, applicationId, after },
      })
    ).data,
  reserve: async (organizationId: string, input: NewDocument, key: string) =>
    (
      await underwritingHttp.post<
        UploadedDocument & {
          upload: {
            url: string;
            headers: Record<string, string>;
            expiresIn: number;
          } | null;
        }
      >(`/organizations/${organizationId}/documents`, input, {
        headers: { "Idempotency-Key": key },
      })
    ).data,
  upload: async (
    organizationId: string,
    id: string,
    file: File,
    onProgress: (progress: number) => void,
    upload: { url: string; headers: Record<string, string> },
  ) => {
    try {
      await axios.put(upload.url, file, {
        headers: upload.headers,
        withCredentials: false,
        timeout: 120000,
        onUploadProgress: (event) => {
          if (event.total)
            onProgress(
              Math.min(99, Math.round((event.loaded / event.total) * 100)),
            );
        },
      });
    } catch {
      throw new Error(
        "Direct storage upload failed or expired. Retry to request a fresh upload URL.",
      );
    }
    return (
      await underwritingHttp.post<UploadedDocument>(
        `/organizations/${organizationId}/documents/${id}/complete`,
      )
    ).data;
  },
  download: async (organizationId: string, id: string) =>
    (
      await underwritingHttp.get<{ url: string; expiresAt: string }>(
        `/organizations/${organizationId}/documents/${id}/download`,
      )
    ).data,
};
export const documentFileMetadata = async (
  file: File,
  type: "policy" | "borrower",
) => {
  if (file.size < 1 || file.size > 20 * 1024 * 1024)
    throw new Error("Choose a nonempty file no larger than 20 MB");
  const extension = file.name.split(".").at(-1)?.toLowerCase();
  const types: Record<string, string> = {
    pdf: "application/pdf",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    csv: "text/csv",
  };
  const mediaType = types[extension ?? ""];
  if (
    !mediaType ||
    (type === DocumentType.POLICY && mediaType !== "application/pdf")
  )
    throw new Error(
      type === DocumentType.POLICY
        ? "Choose a PDF policy document"
        : "Choose a PDF, PNG, JPEG or CSV document",
    );
  const digest = await crypto.subtle.digest(
    "SHA-256",
    await file.arrayBuffer(),
  );
  const sha256 = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return { fileName: file.name, mediaType, byteSize: file.size, sha256 };
};
