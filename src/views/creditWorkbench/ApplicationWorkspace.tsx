import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Card,
  Col,
  Descriptions,
  Drawer,
  Empty,
  Form,
  Input,
  Modal,
  Row,
  Select,
  Space,
  Table,
  Tabs,
  Typography,
} from "antd";
import { Link, useParams, useSearchParams } from "react-router-dom";

import api, {
  workbenchError,
  workbenchPreview,
} from "@src/services/credit-workbench.service";
import {
  AGENT_LABELS,
  PREVIEW_APPLICATIONS,
  PREVIEW_POLICIES,
} from "@src/constants/workbench.constants";
import {
  PageHeading,
  RequestState,
  Status,
} from "@src/shared/components/workbenchUi";
import { formatMoney } from "@src/shared/utils/format";
import { openWorkbenchDownload } from "@src/shared/utils/workbench-download";
import type { SourceReference } from "@src/types/credit-workbench.types";
import type { StartAssessmentValues } from "@src/types/workbench-ui.types";
import FinancialVerification from "./FinancialVerification";
import AssessmentReview from "./AssessmentReview";

const ApplicationWorkspace = () => {
  const { applicationId = "" } = useParams();
  const [search, setSearch] = useSearchParams();
  const cache = useQueryClient();
  const [selectedId, setSelectedId] = useState<string>();
  const [showStart, setShowStart] = useState(false);
  const [source, setSource] = useState<SourceReference>();
  const [requestKey, setRequestKey] = useState(() => crypto.randomUUID());
  const application = useQuery({
    queryKey: ["cw", "application", applicationId],
    queryFn: () => api.application({ applicationId }),
    enabled: !workbenchPreview && Boolean(applicationId),
  });
  const assessments = useQuery({
    queryKey: ["cw", "assessments", applicationId],
    queryFn: () => api.assessments({ applicationId }),
    enabled: !workbenchPreview && Boolean(applicationId),
    refetchInterval: (query) =>
      query.state.data?.some((record) =>
        ["queued", "running"].includes(record.status),
      )
        ? 3000
        : false,
  });
  const metrics = useQuery({
    queryKey: ["cw", "metrics", applicationId],
    queryFn: () => api.metrics({ applicationId }),
    enabled: !workbenchPreview && Boolean(applicationId),
  });
  const documents = useQuery({
    queryKey: ["cw", "evidence", applicationId],
    queryFn: () => api.documents({ type: "borrower", applicationId }),
    enabled: !workbenchPreview && Boolean(applicationId),
  });
  const capabilities = useQuery({
    queryKey: ["cw", "capabilities"],
    queryFn: api.capabilities,
    enabled: !workbenchPreview,
  });
  const policies = useQuery({
    queryKey: ["cw", "policies"],
    queryFn: () => api.documents({ type: "policy" }),
    enabled: !workbenchPreview,
  });
  const record = workbenchPreview
    ? PREVIEW_APPLICATIONS.find((record) => record.id === applicationId)
    : application.data;
  const runs = assessments.data ?? [];
  const assessmentId = selectedId ?? search.get("assessment") ?? runs[0]?.id;
  const loadedAssessment = runs.find((run) => run.id === assessmentId);
  const detail = useQuery({
    queryKey: ["cw", "assessment", applicationId, assessmentId],
    queryFn: () => {
      if (!assessmentId) throw new Error("Select an assessment");
      return api.assessmentDetail({ applicationId, assessmentId });
    },
    enabled: !workbenchPreview && Boolean(assessmentId) && !loadedAssessment,
  });
  const assessment = loadedAssessment ?? detail.data;
  const metric = assessment
    ? metrics.data?.find((run) => run.id === assessment.metricRunId)
    : assessmentId
      ? undefined
      : metrics.data?.[0];
  const policyRows = workbenchPreview
    ? PREVIEW_POLICIES
    : (policies.data?.attachments ?? []);
  const start = useMutation({
    mutationFn: api.startAssessment,
    onSuccess: async (result) => {
      await cache.invalidateQueries({
        queryKey: ["cw", "assessments", applicationId],
      });
      setSelectedId(result.assessmentId);
      setShowStart(false);
      setSearch({ tab: "investigations", assessment: result.assessmentId });
    },
  });
  const retry = useMutation({
    mutationFn: api.retryAgent,
    onSuccess: async (result) => {
      await cache.invalidateQueries({
        queryKey: ["cw", "assessments", applicationId],
      });
      setSelectedId(result.assessmentId);
    },
  });
  const download = useMutation({
    mutationFn: api.documentDownload,
    onSuccess: openWorkbenchDownload,
  });
  const sourcePolicy = Object.values(assessment?.agents ?? {})
    .flatMap((agent) => agent.result?.policySources ?? [])
    .find((passage) => passage.chunkId === source?.id);
  const overview = (
    <div className="cw-stack">
      <Card title="Application summary">
        <Descriptions
          column={{ xs: 1, md: 2 }}
          items={
            record
              ? [
                  {
                    key: "amount",
                    label: "Requested",
                    children: formatMoney(record.requestedAmountPaise),
                  },
                  {
                    key: "term",
                    label: "Term",
                    children: `${record.termMonths} months`,
                  },
                  {
                    key: "type",
                    label: "Borrower type",
                    children: record.borrowerType.replaceAll("_", " "),
                  },
                  {
                    key: "revision",
                    label: "Application revision",
                    children: record.revision,
                  },
                  {
                    key: "purpose",
                    label: "Purpose",
                    children: record.purpose,
                  },
                ]
              : []
          }
        />
      </Card>
      <Card title="Verified financial metrics">
        <RequestState
          loading={metrics.isFetching}
          error={metrics.error}
          retry={() => void metrics.refetch()}
        />
        {metric ? (
          <>
            <p className="cw-muted">
              Period {metric.result.period} · formula{" "}
              {metric.result.formulaVersion} · preserved input snapshot
            </p>
            <Table
              rowKey="id"
              pagination={false}
              dataSource={metric.result.metrics}
              columns={[
                {
                  title: "Metric",
                  render: (_, row) => row.id.toUpperCase().replaceAll("_", " "),
                },
                {
                  title: "Value",
                  render: (_, row) => row.value ?? "Not available",
                },
                { title: "Unit", dataIndex: "unit" },
                {
                  title: "Result",
                  render: (_, row) => <Status value={row.status} />,
                },
              ]}
            />
          </>
        ) : (
          <Empty description="No verified financial snapshot is available" />
        )}
        <p className="cw-muted">
          Amounts stay in exact paise and ratios retain their backend precision.
          Missing inputs are not treated as zero.
        </p>
      </Card>
    </div>
  );
  const investigations = (
    <div className="cw-stack">
      <Alert
        type="info"
        showIcon
        message="Four investigations, one human decision"
        description="Agents inspect read-only evidence and approved policies. They do not calculate authoritative metrics or approve lending."
      />
      <RequestState
        loading={assessments.isFetching}
        error={assessments.error ?? detail.error}
        retry={() => {
          void assessments.refetch();
          if (assessmentId) void detail.refetch();
        }}
      />
      {retry.isError && (
        <Alert type="error" message={workbenchError(retry.error)} />
      )}
      <Row gutter={[20, 20]}>
        {Object.entries(AGENT_LABELS).map(([name, label]) => {
          const agent = assessment?.agents[name];
          return (
            <Col xs={24} md={12} key={name}>
              <Card className="cw-agent-card" title={label}>
                <Status value={agent?.status ?? "not_run"} />
                {agent?.result?.findings.length ? (
                  agent.result.findings.map((finding, index) => (
                    <div key={index}>
                      <p>
                        <strong>{finding.category.replaceAll("_", " ")}</strong>
                        <br />
                        {finding.summary}
                      </p>
                      <Space wrap>
                        {finding.references.map((reference) => (
                          <Button
                            size="small"
                            key={`${reference.type}:${reference.id}`}
                            onClick={() => setSource(reference)}
                          >
                            Open {reference.type} source
                          </Button>
                        ))}
                      </Space>
                    </div>
                  ))
                ) : (
                  <p>
                    {agent?.status === "running"
                      ? "Looking up supporting evidence…"
                      : agent?.status === "failed"
                        ? "This investigation did not complete. Other saved results remain available."
                        : "Findings will appear after the investigation runs."}
                  </p>
                )}
                {agent?.status === "failed" && assessmentId && (
                  <Button
                    disabled={workbenchPreview}
                    loading={retry.isPending}
                    onClick={() =>
                      retry.mutate(
                        retry.isError &&
                          retry.variables?.agent === name &&
                          retry.variables.assessmentId === assessmentId
                          ? retry.variables
                          : {
                              applicationId,
                              assessmentId,
                              agent: name,
                              requestKey: crypto.randomUUID(),
                            },
                      )
                    }
                  >
                    Retry this investigation
                  </Button>
                )}
              </Card>
            </Col>
          );
        })}
      </Row>
    </div>
  );
  const evidence = (
    <div className="cw-stack">
      <Card title="Borrower evidence">
        <RequestState
          loading={documents.isFetching}
          error={documents.error ?? capabilities.error}
          retry={() => {
            void documents.refetch();
            void capabilities.refetch();
          }}
        />
        {(!capabilities.data?.borrowerFormats.length || workbenchPreview) && (
          <Alert
            type="info"
            showIcon
            message="Borrower uploads are not enabled by the current backend"
            description="Existing evidence can be inspected below. A document's presence does not establish verified financial values."
          />
        )}
        <Table
          className="cw-section"
          rowKey="id"
          pagination={false}
          dataSource={documents.data?.attachments ?? []}
          columns={[
            { title: "Document", dataIndex: "title" },
            { title: "Type", dataIndex: "documentType" },
            {
              title: "Status",
              render: (_, row) => <Status value={row.status} />,
            },
            {
              title: "",
              render: (_, row) => (
                <Button
                  type="link"
                  onClick={() => download.mutate({ id: row.id })}
                >
                  Open original
                </Button>
              ),
            },
          ]}
        />
        {download.isError && (
          <Alert type="error" message={workbenchError(download.error)} />
        )}
      </Card>
      <FinancialVerification
        key={applicationId}
        applicationId={applicationId}
      />
    </div>
  );
  return (
    <>
      <Link to="/applications">← Applications</Link>
      <PageHeading
        eyebrow="BORROWER WORKSPACE"
        title={record?.borrowerName ?? "Application workspace"}
        description={
          record
            ? `${record.productCode} · ${formatMoney(record.requestedAmountPaise)} requested · ${record.termMonths} months`
            : "Evidence, investigations and preserved review outcomes."
        }
        action={
          <Button
            type="primary"
            disabled={!record || workbenchPreview}
            onClick={() => setShowStart(true)}
          >
            Run investigation
          </Button>
        }
      />
      <RequestState
        loading={application.isFetching}
        error={application.error}
        retry={() => void application.refetch()}
      />
      {record && (
        <Space className="cw-toolbar">
          <Status value={record.status} />
          <Select
            aria-label="Assessment history"
            style={{ minWidth: 280 }}
            value={assessmentId}
            placeholder="No assessments yet"
            onChange={(value) => {
              setSelectedId(value);
              setSearch({
                tab: search.get("tab") ?? "overview",
                assessment: value,
              });
            }}
            options={runs.map((run) => ({
              value: run.id,
              label: `${new Date(run.createdAt).toLocaleString()} · ${run.status.replaceAll("_", " ")}`,
            }))}
          />
        </Space>
      )}
      <Tabs
        activeKey={search.get("tab") ?? "overview"}
        onChange={(tab) =>
          setSearch({
            tab,
            ...(assessmentId ? { assessment: assessmentId } : {}),
          })
        }
        items={[
          { key: "overview", label: "Overview", children: overview },
          {
            key: "investigations",
            label: "Investigations",
            children: investigations,
          },
          { key: "evidence", label: "Evidence", children: evidence },
          {
            key: "review",
            label: "Review & reports",
            children: assessmentId ? (
              <AssessmentReview
                key={`${applicationId}:${assessmentId}`}
                applicationId={applicationId}
                assessmentId={assessmentId}
              />
            ) : (
              <Empty description="Run an investigation before reviewing an assessment" />
            ),
          },
        ]}
      />
      <Modal
        title="Start a credit investigation"
        open={showStart}
        onCancel={() => {
          if (!start.isPending) setShowStart(false);
        }}
        footer={null}
      >
        <p>
          Select a policy version for this product. Only an approved, effective
          version can be used.
        </p>
        <Form
          layout="vertical"
          disabled={start.isPending}
          onValuesChange={() => {
            setRequestKey(crypto.randomUUID());
            start.reset();
          }}
          onFinish={(values: StartAssessmentValues) =>
            start.mutate({ ...values, applicationId, requestKey })
          }
        >
          <Form.Item
            name="policyVersionId"
            label="Policy version"
            rules={[{ required: true }]}
          >
            <Select
              options={policyRows
                .filter((policy) => policy.productCode === record?.productCode)
                .map((policy) => ({
                  value: policy.policyVersionId ?? policy.id,
                  label: `${policy.title} · ${policy.policyVersion}`,
                }))}
            />
          </Form.Item>
          <Form.Item
            name="assessmentDate"
            label="Assessment date"
            rules={[{ required: true }]}
          >
            <Input type="date" />
          </Form.Item>
          {start.isError && (
            <Alert type="error" message={workbenchError(start.error)} />
          )}
          <Button
            type="primary"
            htmlType="submit"
            disabled={workbenchPreview}
            loading={start.isPending}
          >
            Run four investigations
          </Button>
        </Form>
      </Modal>
      <Drawer
        title="Supporting evidence"
        width={620}
        open={Boolean(source)}
        onClose={() => setSource(undefined)}
      >
        {source?.type === "policy" && sourcePolicy ? (
          <>
            <p>
              {sourcePolicy.policyVersion} · pages {sourcePolicy.pageStart}–
              {sourcePolicy.pageEnd}
            </p>
            <div className="cw-source">
              {source?.quote ?? sourcePolicy.text}
            </div>
            <Typography.Text type="secondary">
              {sourcePolicy.clauseReference ??
                sourcePolicy.sectionPath.join(" / ")}
            </Typography.Text>
          </>
        ) : source?.type === "document" ? (
          <>
            <p>Open the original borrower document to inspect the record.</p>
            <Button
              onClick={() => source && download.mutate({ id: source.id })}
              loading={download.isPending}
            >
              Open original document
            </Button>
          </>
        ) : source?.type === "metric" ? (
          <>
            <p>Verified financial snapshot</p>
            <Table
              rowKey="id"
              pagination={false}
              dataSource={
                metrics.data?.find((run) => run.id === source.id)?.result
                  .metrics ?? []
              }
              columns={[
                { title: "Metric", dataIndex: "id" },
                { title: "Value", dataIndex: "value" },
                { title: "Exact numerator", dataIndex: "numerator" },
                { title: "Denominator", dataIndex: "denominator" },
              ]}
            />
          </>
        ) : (
          <p>
            Application reference: {source?.id}. The application facts are
            available in Overview.
          </p>
        )}
        {download.isError && (
          <Alert type="error" message={workbenchError(download.error)} />
        )}
      </Drawer>
    </>
  );
};
export default ApplicationWorkspace;
