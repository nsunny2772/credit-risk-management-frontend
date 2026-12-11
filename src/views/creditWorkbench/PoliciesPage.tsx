import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Card,
  Drawer,
  Empty,
  Form,
  Input,
  Modal,
  Progress,
  Pagination,
  Select,
  Space,
  Table,
  Typography,
} from "antd";

import api, {
  workbenchError,
  workbenchPreview,
} from "@src/services/credit-workbench.service";
import {
  PREVIEW_POLICIES,
  POLICY_PROCESSING_ACTIVE,
  POLICY_REFRESH_INTERVAL_MS,
  POLICY_REFRESH_LIMIT,
} from "@src/constants/workbench.constants";
import {
  PageHeading,
  RequestState,
  Status,
} from "@src/shared/components/workbenchUi";
import { openWorkbenchDownload } from "@src/shared/utils/workbench-download";
import type {
  DocumentRecord,
  PolicyQuery,
  PolicyUpload,
} from "@src/types/credit-workbench.types";
import type { PolicyUploadValues } from "@src/types/workbench-ui.types";

import PolicyRules from "./PolicyRules";
import PolicyGovernance from "./PolicyGovernance";

const PoliciesPage = () => {
  const cache = useQueryClient();
  const [after, setAfter] = useState<string>();
  const [cursors, setCursors] = useState<(string | undefined)[]>([]);
  const [showUpload, setShowUpload] = useState(false);
  const [file, setFile] = useState<File>();
  const [progress, setProgress] = useState(0);
  const [page, setPage] = useState(1);
  const [source, setSource] = useState<DocumentRecord>();
  const [policyForm] = Form.useForm<PolicyUploadValues>();
  const documents = useQuery({
    queryKey: ["cw", "policies", after],
    queryFn: () => api.documents({ type: "policy", after }),
    enabled: !workbenchPreview,
    refetchInterval: (query) =>
      !query.state.error &&
      query.state.dataUpdateCount < POLICY_REFRESH_LIMIT &&
      query.state.data?.attachments.some((row) =>
        POLICY_PROCESSING_ACTIVE.includes(row.processingStatus),
      )
        ? POLICY_REFRESH_INTERVAL_MS
        : false,
  });
  const extraction = useQuery({
    queryKey: ["cw", "extraction", source?.id, page],
    queryFn: () => {
      if (!source) throw new Error("Select a document");
      return api.extraction({ id: source.id, page });
    },
    enabled: !workbenchPreview && Boolean(source),
  });
  const embeddings = useQuery({
    queryKey: ["cw", "policy-embeddings", source?.id],
    queryFn: () => {
      if (!source) throw new Error("Select a document");
      return api.embeddings({ id: source.id });
    },
    enabled: !workbenchPreview && Boolean(source),
    refetchInterval: (query) =>
      !query.state.error &&
      query.state.dataUpdateCount < POLICY_REFRESH_LIMIT &&
      (!query.state.data?.runs.length ||
        query.state.data.runs.some((run) =>
          ["PENDING", "EMBEDDING"].includes(run.status),
        ))
        ? POLICY_REFRESH_INTERVAL_MS
        : false,
  });
  const upload = useMutation({
    mutationFn: (input: PolicyUpload) => api.uploadPolicy(input),
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: ["cw", "policies"] });
      setShowUpload(false);
      setFile(undefined);
      policyForm.resetFields();
    },
  });
  const answer = useMutation({ mutationFn: api.answer });
  const download = useMutation({
    mutationFn: api.documentDownload,
    onSuccess: openWorkbenchDownload,
  });
  const rows = workbenchPreview
    ? PREVIEW_POLICIES
    : (documents.data?.attachments ?? []);
  return (
    <>
      <PageHeading
        eyebrow="POLICY KNOWLEDGE"
        title="Policies & source evidence"
        description="Manage lending documents and find answers grounded in the exact policy version."
        action={
          <Button type="primary" onClick={() => setShowUpload(true)}>
            + Upload policy
          </Button>
        }
      />
      <RequestState
        loading={documents.isFetching}
        error={documents.error}
        retry={() => void documents.refetch()}
      />
      <Card title="Policy documents">
        <Table
          rowKey="id"
          dataSource={rows}
          pagination={false}
          scroll={{ x: 700 }}
          columns={[
            {
              title: "Document",
              render: (_, row) => (
                <Button
                  type="link"
                  onClick={() => {
                    setPage(1);
                    setSource(row);
                  }}
                >
                  {row.title}
                </Button>
              ),
            },
            { title: "Version", dataIndex: "policyVersion" },
            { title: "Product", dataIndex: "productCode" },
            {
              title: "Upload",
              render: (_, row) => <Status value={row.status} />,
            },
            {
              title: "Processing",
              render: (_, row) => <Status value={row.processingStatus} />,
            },
          ]}
          locale={{
            emptyText: <Empty description="Upload your first policy PDF" />,
          }}
        />
        <Space className="cw-section">
          <Button
            disabled={!cursors.length}
            onClick={() => {
              setAfter(cursors.at(-1));
              setCursors(cursors.slice(0, -1));
            }}
          >
            Previous
          </Button>
          <Button
            disabled={!documents.data?.nextCursor}
            onClick={() => {
              setCursors([...cursors, after]);
              setAfter(documents.data?.nextCursor ?? undefined);
            }}
          >
            Next
          </Button>
        </Space>
      </Card>
      <Card className="cw-section" title="Ask your approved policies">
        <Typography.Paragraph type="secondary">
          Answers cite policy passages. They do not approve a loan or turn
          document text into an executable rule.
        </Typography.Paragraph>
        <Form
          layout="vertical"
          onFinish={(values: PolicyQuery) => answer.mutate(values)}
        >
          <Form.Item
            name="policyVersionId"
            label="Policy version"
            rules={[{ required: true }]}
          >
            <Select
              placeholder="Select a policy version"
              options={rows.map((doc) => ({
                label: `${doc.title} · ${doc.policyVersion}`,
                value: doc.policyVersionId ?? doc.id,
              }))}
            />
          </Form.Item>
          <Space wrap align="start">
            <Form.Item
              name="productCode"
              label="Loan product"
              rules={[{ required: true }]}
            >
              <Input placeholder="SME_TERM" />
            </Form.Item>
            <Form.Item
              name="assessmentDate"
              label="Policy as of"
              rules={[{ required: true }]}
            >
              <Input type="date" />
            </Form.Item>
          </Space>
          <Form.Item
            name="query"
            label="Question"
            rules={[{ required: true, max: 2000 }]}
          >
            <Input.TextArea
              rows={3}
              placeholder="What evidence is required to assess repayment capacity?"
            />
          </Form.Item>
          <Button
            htmlType="submit"
            type="primary"
            disabled={workbenchPreview}
            loading={answer.isPending}
          >
            Find a sourced answer
          </Button>
        </Form>
        {answer.isError && (
          <Alert
            className="cw-section"
            type="error"
            message={workbenchError(answer.error)}
          />
        )}
        {answer.data && (
          <div className="cw-section">
            {answer.data.status === "insufficient_evidence" ? (
              <Alert
                type="info"
                message="The retrieved policy evidence does not support an answer."
              />
            ) : (
              answer.data.claims.map((claim, index) => (
                <div key={index}>
                  <p>{claim.text}</p>
                  {claim.citations.map((citation) => (
                    <blockquote className="cw-source" key={citation.chunkId}>
                      {citation.quote}
                      <br />
                      <small>
                        {
                          answer.data?.sources.find(
                            (source) => source.chunkId === citation.chunkId,
                          )?.policyVersion
                        }{" "}
                        · Source {citation.chunkId}
                      </small>
                    </blockquote>
                  ))}
                </div>
              ))
            )}
          </div>
        )}
      </Card>
      <section className="cw-section">
        <PolicyGovernance documents={rows} />
      </section>
      <section className="cw-section">
        <PolicyRules documents={rows} />
      </section>
      <Modal
        title="Upload a policy document"
        open={showUpload}
        onCancel={() => {
          if (!upload.isPending) setShowUpload(false);
        }}
        footer={null}
        maskClosable={!upload.isPending}
        destroyOnHidden
      >
        <p className="cw-muted">
          Keep the original PDF and its version together. Maximum file size: 20
          MB.
        </p>
        <Form
          form={policyForm}
          disabled={upload.isPending}
          layout="vertical"
          onValuesChange={() => {
            upload.reset();
          }}
          onFinish={(values: PolicyUploadValues) => {
            if (file) {
              setProgress(0);
              upload.mutate({
                ...values,
                file,
                requestKey: crypto.randomUUID(),
                onProgress: setProgress,
              });
            }
          }}
        >
          <Form.Item
            name="title"
            label="Policy title"
            rules={[{ required: true, max: 200 }]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            name="policyKey"
            label="Policy reference"
            rules={[{ required: true, max: 100 }]}
          >
            <Input placeholder="small-business-lending" />
          </Form.Item>
          <Space wrap align="start">
            <Form.Item
              name="policyVersion"
              label="Version"
              rules={[{ required: true, max: 100 }]}
            >
              <Input placeholder="2026.1" />
            </Form.Item>
            <Form.Item
              name="productCode"
              label="Loan product"
              rules={[{ required: true, max: 100 }]}
            >
              <Input placeholder="SME_TERM" />
            </Form.Item>
          </Space>
          <div className="cw-file-drop">
            <strong>Select the original policy PDF</strong>
            <br />
            <input
              aria-label="Policy PDF"
              type="file"
              accept=".pdf,application/pdf"
              disabled={upload.isPending}
              onChange={(event) => {
                setFile(event.target.files?.[0]);
                upload.reset();
              }}
            />
          </div>
          {file && (
            <p>
              {file.name} · {(file.size / 1024 / 1024).toFixed(2)} MB
            </p>
          )}
          {upload.isPending && <Progress percent={progress} />}
          {upload.isError && (
            <Alert
              type="error"
              message={workbenchError(upload.error)}
              action={
                <Button
                  onClick={() =>
                    upload.variables && upload.mutate(upload.variables)
                  }
                >
                  Retry same upload
                </Button>
              }
            />
          )}
          <Button
            className="cw-section"
            type="primary"
            htmlType="submit"
            disabled={workbenchPreview || !file || upload.isError}
            loading={upload.isPending}
          >
            Upload policy
          </Button>
        </Form>
      </Modal>
      <Drawer
        title={source?.title ?? "Policy source"}
        width={660}
        open={Boolean(source)}
        onClose={() => setSource(undefined)}
      >
        <Space>
          <Status
            value={
              documents.data?.attachments.find((row) => row.id === source?.id)
                ?.processingStatus ??
              source?.processingStatus ??
              "not_started"
            }
          />
          <Button
            onClick={() => {
              void documents.refetch();
              void extraction.refetch();
              void embeddings.refetch();
            }}
          >
            Refresh processing
          </Button>
          <Button
            disabled={workbenchPreview || !source}
            loading={download.isPending}
            onClick={() => source && download.mutate({ id: source.id })}
          >
            Open original PDF
          </Button>
        </Space>
        {!workbenchPreview && (
          <div className="cw-section">
            <Typography.Text strong>Search indexing</Typography.Text>
            {embeddings.data?.runs.length ? (
              embeddings.data.runs.map((run) => (
                <p key={run.id}>
                  <Status value={run.status} />
                  {run.errorCode && <span> {run.errorCode}</span>}
                </p>
              ))
            ) : (
              <p>Indexing has not started.</p>
            )}
            <RequestState
              loading={embeddings.isFetching}
              error={embeddings.error}
              retry={() => void embeddings.refetch()}
            />
          </div>
        )}
        {download.isError && (
          <Alert type="error" message={workbenchError(download.error)} />
        )}
        <RequestState
          loading={extraction.isFetching}
          error={extraction.error}
          retry={() => void extraction.refetch()}
        />
        {workbenchPreview ? (
          <div className="cw-source">
            Sample policy preview. No lending clause or threshold has been
            approved.
          </div>
        ) : (
          extraction.data?.page.elements.map((element) => (
            <section key={element.id}>
              <small className="cw-muted">
                Page {extraction.data?.page.pageNumber} ·{" "}
                {element.sectionPath.join(" / ")}
              </small>
              <div className="cw-source">{element.text}</div>
            </section>
          ))
        )}
        {extraction.data && extraction.data.totalPages > 1 && (
          <Pagination
            current={page}
            pageSize={1}
            total={extraction.data.totalPages}
            showSizeChanger={false}
            onChange={setPage}
          />
        )}
        <p className="cw-muted">
          Review the original source when text or table extraction needs
          clarification. Local indexing starts after structural validation;
          indexing does not approve the policy. Processing refreshes for up to
          two minutes, then use Refresh processing.
        </p>
      </Drawer>
    </>
  );
};
export default PoliciesPage;
