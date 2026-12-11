import axios, { type AxiosRequestConfig } from "axios";

import type {
  QueueActivity,
  QueueStateInput,
  DependencyStatus,
} from "@src/types/operations-ui.types";
import { statementSourceSchema } from "@src/models/statement-source.model";
import type {
  BorrowerExtraction,
  StatementSourceInput,
  StatementSource,
} from "@src/types/financial-verification.types";

import type {
  ExtractionPage,
  PolicyExtractionSelection,
  MetricCalculationResult,
  MetricCalculationSelection,
  ReviewHistorySelection,
  ReportCreation,
  RuleSetCreation,
  PolicyTransition,
  RuleSetTransition,
  PolicyVersionRecord,
  ApplicationRecord,
  ApplicationCreate,
  ApplicationSelection,
  Selection,
  CursorInput,
  DocumentRecord,
  DocumentListInput,
  PolicyUpload,
  AssessmentRecord,
  AssessmentSelection,
  AssessmentStart,
  AssessmentRetry,
  MetricRun,
  ReviewBundle,
  ReviewActionInput,
  ReviewEvent,
  ReportRecord,
  ReportSelection,
  RequestIdentity,
  Download,
  PolicyQuery,
  PolicyAnswer,
  PolicyPassage,
  PolicySelection,
  RuleSet,
} from "@src/types/credit-workbench.types";

const workspaceId = (import.meta.env.VITE_WORKSPACE_ID ?? "").trim();
export const workbenchPreview =
  import.meta.env.VITE_WORKBENCH_PREVIEW === "true";
let workspace: Promise<string> | undefined;
const http = axios.create({
  baseURL: `${import.meta.env.VITE_API_BASE_URL || ""}/api/underwriting`,
  timeout: 20000,
});
const root = async () => {
  if (workbenchPreview) throw new Error("Preview mode does not save changes");
  let id = workspaceId;
  if (!id) {
    workspace ??= request<{ workspaceId: string; authentication: string }>({
      url: "/workspace",
    })
      .then((result) => {
        if (
          result.authentication !== "local_operator" ||
          !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(
            result.workspaceId,
          )
        )
          throw new Error("The backend did not return a local workspace");
        return result.workspaceId;
      })
      .catch((error) => {
        workspace = undefined;
        throw error;
      });
    id = await workspace;
  }
  if (
    !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id)
  )
    throw new Error("The workspace identifier is invalid");
  return `/organizations/${encodeURIComponent(id)}`;
};
const request = async <T>(options: AxiosRequestConfig) => {
  const response = await http.request<T>(options);
  return response.data;
};
const appPath = async ({ applicationId }: ApplicationSelection) =>
  `${await root()}/applications/${encodeURIComponent(applicationId)}`;
const assessmentPath = async (input: AssessmentSelection) =>
  `${await appPath(input)}/assessments/${encodeURIComponent(input.assessmentId)}`;
const keyHeaders = ({ requestKey }: RequestIdentity) => ({
  "Idempotency-Key": requestKey,
});
const createWorkbenchService = () => {
  const applications = async ({ after }: CursorInput = {}) => {
    const result = await request<{
      applications: ApplicationRecord[];
      nextCursor: string | null;
    }>({ url: `${await root()}/applications`, params: { after } });
    return result;
  };
  const createApplication = async ({
    input,
    requestKey,
  }: ApplicationCreate) => {
    const result = await request<ApplicationRecord>({
      method: "POST",
      url: `${await root()}/applications`,
      data: input,
      headers: keyHeaders({ requestKey }),
    });
    return result;
  };
  const application = async ({ applicationId }: ApplicationSelection) => {
    const result = await request<{ application: ApplicationRecord }>({
      url: await appPath({ applicationId }),
    });
    return result.application;
  };
  const documents = async (input: DocumentListInput) => {
    const result = await request<{
      attachments: DocumentRecord[];
      nextCursor: string | null;
    }>({ url: `${await root()}/documents`, params: input });
    return result;
  };
  const capabilities = async () => {
    const result = await request<{
      storage: string;
      maxBytes: number;
      borrowerFormats: string[];
    }>({ url: `${await root()}/documents/capabilities` });
    return result;
  };
  const uploadPolicy = async ({
    file,
    title,
    policyKey,
    policyVersion,
    productCode,
    requestKey,
    onProgress,
  }: PolicyUpload) => {
    if (
      !file.size ||
      file.size > 20 * 1024 * 1024 ||
      !file.name.toLowerCase().endsWith(".pdf")
    )
      throw new Error("Choose a nonempty PDF up to 20 MB");
    const digest = await crypto.subtle.digest(
      "SHA-256",
      await file.arrayBuffer(),
    );
    const sha256 = Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
    const document = await request<
      DocumentRecord & {
        upload: { url: string; headers: Record<string, string> } | null;
      }
    >({
      method: "POST",
      url: `${await root()}/documents`,
      headers: keyHeaders({ requestKey }),
      data: {
        type: "policy",
        documentType: "policy",
        title,
        policyKey,
        policyVersion,
        productCode,
        fileName: file.name,
        mediaType: "application/pdf",
        byteSize: file.size,
        sha256,
      },
    });
    let completed = document;
    if (document.upload) {
      await axios.put(document.upload.url, file, {
        headers: document.upload.headers,
        timeout: 120000,
        onUploadProgress: (event) => {
          if (event.total)
            onProgress?.(Math.round((event.loaded / event.total) * 95));
        },
      });
      completed = await request<typeof document>({
        method: "POST",
        url: `${await root()}/documents/${document.id}/complete`,
      });
    }
    onProgress?.(100);
    return completed;
  };
  const documentDownload = async ({ id }: Selection) => {
    const result = await request<Download>({
      url: `${await root()}/documents/${encodeURIComponent(id)}/download`,
    });
    return result;
  };
  const extraction = async ({ id, page = 1 }: PolicyExtractionSelection) => {
    const result = await request<ExtractionPage>({
      url: `${await root()}/documents/${encodeURIComponent(id)}/extraction`,
      params: { page },
    });
    return result;
  };
  const embeddings = async ({ id }: Selection) => {
    const result = await request<{
      runs: { id: string; status: string; errorCode: string | null }[];
    }>({
      url: `${await root()}/documents/${encodeURIComponent(id)}/embeddings`,
    });
    return result;
  };
  const metrics = async (input: ApplicationSelection) => {
    const result = await request<{ runs: MetricRun[] }>({
      url: `${await appPath(input)}/metrics`,
    });
    return result.runs;
  };
  const startBorrowerExtraction = async ({ id }: Selection) => {
    const result = await request<{ accepted: boolean; runId: string }>({
      method: "POST",
      url: `${await root()}/documents/${encodeURIComponent(id)}/borrower-extraction`,
      data: {},
    });
    return result;
  };
  const borrowerExtractions = async ({ id }: Selection) => {
    const result = await request<{ extractions: BorrowerExtraction[] }>({
      url: `${await root()}/documents/${encodeURIComponent(id)}/borrower-extraction`,
    });
    return result.extractions;
  };
  const statementSource = async ({
    documentId,
    sourceSha256,
    artifact,
  }: StatementSourceInput): Promise<StatementSource> => {
    const address = new URL(artifact.url);
    if (!["http:", "https:"].includes(address.protocol))
      throw new Error("Invalid source download address");
    const response = await axios.get<ArrayBuffer>(address.href, {
      responseType: "arraybuffer",
      timeout: 30000,
    });
    if (response.data.byteLength > 10000000)
      throw new Error("The source exceeds the supported size");
    const digest = await crypto.subtle.digest("SHA-256", response.data);
    const hash = Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
    if (hash !== artifact.sha256)
      throw new Error(
        "The source checksum does not match; reload the evidence",
      );
    const body: unknown = JSON.parse(new TextDecoder().decode(response.data));
    if (!body || typeof body !== "object" || !("document" in body))
      throw new Error("The statement source is unavailable");
    const source = await statementSourceSchema.validate(body.document, {
      strict: true,
    });
    if (
      source.documentId !== documentId ||
      source.sourceSha256 !== sourceSha256
    )
      throw new Error("The statement does not match the selected document");
    return source;
  };
  const calculate = async (input: MetricCalculationSelection) => {
    const result = await request<MetricCalculationResult>({
      method: "POST",
      url: `${await appPath(input)}/metrics`,
      data: input.calculation,
    });
    return result;
  };
  const assessmentDetail = async (input: AssessmentSelection) => {
    const result = await request<AssessmentRecord>({
      url: await assessmentPath(input),
    });
    return result;
  };
  const queueActivity = async ({ state }: QueueStateInput) => {
    const result = await request<QueueActivity>({
      url: `${await root()}/operations/jobs`,
      params: { state },
    });
    return result;
  };
  const dependencyStatus = async () => {
    const response = await axios.get<DependencyStatus>(
      `${import.meta.env.VITE_API_BASE_URL || ""}/health/dependencies`,
      {
        timeout: 15000,
        validateStatus: (status) => status === 200 || status === 503,
      },
    );
    return response.data;
  };
  const assessments = async (input: ApplicationSelection) => {
    const result = await request<{ assessments: AssessmentRecord[] }>({
      url: `${await appPath(input)}/assessments`,
    });
    return result.assessments;
  };
  const startAssessment = async (input: AssessmentStart) => {
    const result = await request<{ assessmentId: string }>({
      method: "POST",
      url: `${await appPath(input)}/assessments`,
      data: {
        policyVersionId: input.policyVersionId,
        assessmentDate: input.assessmentDate,
      },
      headers: keyHeaders(input),
    });
    return result;
  };
  const retryAgent = async (input: AssessmentRetry) => {
    const result = await request<{ assessmentId: string }>({
      method: "POST",
      url: `${await assessmentPath(input)}/retry`,
      data: { agent: input.agent },
      headers: keyHeaders(input),
    });
    return result;
  };
  const review = async (input: AssessmentSelection) => {
    const result = await request<ReviewBundle>({
      url: `${await assessmentPath(input)}/review`,
    });
    return result;
  };
  const reviewEvents = async (input: ReviewHistorySelection) => {
    const result = await request<{
      events: ReviewEvent[];
      nextCursor: number | null;
    }>({
      url: `${await assessmentPath(input)}/review/events`,
      params: { beforeRevision: input.beforeRevision },
    });
    return result;
  };
  const reviewAction = async (input: ReviewActionInput) => {
    const result = await request<ReviewEvent>({
      method: "POST",
      url: `${await assessmentPath(input)}/review/actions`,
      headers: keyHeaders(input),
      data: {
        action: input.action,
        reason: input.reason,
        expectedRevision: input.expectedRevision,
        acknowledgeLimitations: input.acknowledgeLimitations,
      },
    });
    return result;
  };
  const reports = async (input: AssessmentSelection) => {
    const result = await request<{ reports: ReportRecord[] }>({
      url: `${await assessmentPath(input)}/reports`,
    });
    return result.reports;
  };
  const createReport = async (input: ReportCreation) => {
    const result = await request<ReportRecord>({
      method: "POST",
      url: `${await assessmentPath(input)}/reports`,
      data: {},
      headers: keyHeaders(input),
    });
    return result;
  };
  const reportDownload = async (input: ReportSelection) => {
    const result = await request<Download>({
      url: `${await assessmentPath(input)}/reports/${encodeURIComponent(input.reportId)}/download`,
    });
    return result;
  };
  const retrieve = async (input: PolicyQuery) => {
    const result = await request<{ passages: PolicyPassage[] }>({
      method: "POST",
      url: `${await root()}/policies/retrieve`,
      data: { ...input, topK: 5 },
    });
    return result;
  };
  const answer = async (input: PolicyQuery) => {
    const result = await request<PolicyAnswer>({
      method: "POST",
      url: `${await root()}/policies/answer`,
      data: input,
    });
    return result;
  };
  const ruleSets = async ({ policyVersionId }: PolicySelection) => {
    const result = await request<{ ruleSets: RuleSet[] }>({
      url: `${await root()}/policy-versions/${encodeURIComponent(policyVersionId)}/rule-sets`,
    });
    return result.ruleSets;
  };
  const createRuleSet = async (input: RuleSetCreation) => {
    const result = await request<RuleSet>({
      method: "POST",
      url: `${await root()}/policy-versions/${encodeURIComponent(input.policyVersionId)}/rule-sets`,
      headers: keyHeaders(input),
      data: input.definition,
    });
    return result;
  };
  const transitionPolicy = async (input: PolicyTransition) => {
    const { policyVersionId, ...data } = input;
    const result = await request<PolicyVersionRecord>({
      method: "POST",
      url: `${await root()}/policy-versions/${encodeURIComponent(policyVersionId)}/transition`,
      data,
    });
    return result;
  };
  const transitionRuleSet = async (input: RuleSetTransition) => {
    const result = await request<RuleSet>({
      method: "POST",
      url: `${await root()}/policy-versions/${encodeURIComponent(input.policyVersionId)}/rule-sets/${encodeURIComponent(input.ruleSetId)}/transition`,
      data: { action: input.action, reason: input.reason },
    });
    return result;
  };
  const evaluateRules = async (input: AssessmentSelection) => {
    const result = await request({
      method: "POST",
      url: `${await assessmentPath(input)}/rule-evaluations`,
      data: {},
    });
    return result;
  };
  return {
    applications,
    createApplication,
    application,
    documents,
    capabilities,
    uploadPolicy,
    documentDownload,
    extraction,
    embeddings,
    metrics,
    startBorrowerExtraction,
    borrowerExtractions,
    statementSource,
    calculate,
    assessmentDetail,
    queueActivity,
    dependencyStatus,
    assessments,
    startAssessment,
    retryAgent,
    review,
    reviewEvents,
    reviewAction,
    reports,
    createReport,
    reportDownload,
    retrieve,
    answer,
    ruleSets,
    createRuleSet,
    transitionPolicy,
    transitionRuleSet,
    evaluateRules,
  };
};
export const workbenchError = (error: unknown) =>
  axios.isAxiosError(error)
    ? (error.response?.data?.error?.message ??
      "The backend could not be reached")
    : error instanceof Error
      ? error.message
      : "The action could not be completed";
export default createWorkbenchService();
