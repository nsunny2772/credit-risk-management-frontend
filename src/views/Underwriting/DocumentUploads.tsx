import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  Progress,
  Select,
  Space,
  Spin,
  Table,
  Tag,
  Typography,
} from "antd";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";

import {
  documentApi,
  DocumentType,
  documentFileMetadata,
  type NewDocument,
  type UploadedDocument,
} from "@src/services/document-upload.service";
import { formatDateTime } from "@src/shared/utils/format";

const errorMessage = (error: unknown) =>
  axios.isAxiosError(error) &&
  typeof error.response?.data?.error?.message === "string"
    ? error.response.data.error.message
    : error instanceof Error
      ? error.message
      : "The document request failed. Retry shortly.";
const DocumentDownload = ({
  organizationId,
  document,
}: {
  organizationId: string;
  document: UploadedDocument;
}) => {
  const download = useMutation({
    mutationFn: () => documentApi.download(organizationId, document.id),
  });
  const data = download.data;
  const reset = download.reset;
  useEffect(() => {
    if (!data) return;
    const timer = setTimeout(
      reset,
      Math.max(0, new Date(data.expiresAt).getTime() - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [data, reset]);
  if (document.status !== "UPLOADED")
    return (
      <Typography.Text type="secondary">
        Select the original file to retry its upload
      </Typography.Text>
    );
  return (
    <Space direction="vertical">
      <Button onClick={() => download.mutate()} loading={download.isPending}>
        Get download link
      </Button>
      {data && (
        <a href={data.url} target="_blank" rel="noopener noreferrer">
          Download original · expires shortly
        </a>
      )}
      {download.isError && (
        <Typography.Text type="danger">
          {errorMessage(download.error)}
        </Typography.Text>
      )}
    </Space>
  );
};

export const DocumentUploads = ({
  subject,
  organizationId,
  role,
  type,
  applicationId,
}: {
  subject: string;
  organizationId: string;
  role: string;
  type: "policy" | "borrower";
  applicationId?: string;
}) => {
  const client = useQueryClient();
  const [file, setFile] = useState<File>();
  const [progress, setProgress] = useState(0);
  const [after, setAfter] = useState<string>();
  const attempt = useRef<{ fingerprint: string; key: string } | undefined>(
    undefined,
  );
  const capabilities = useQuery({
    queryKey: [
      "underwriting",
      subject,
      organizationId,
      "document-capabilities",
    ],
    queryFn: () => documentApi.capabilities(organizationId),
  });
  const documents = useQuery({
    queryKey: [
      "underwriting",
      subject,
      organizationId,
      "documents",
      type,
      applicationId,
      after,
    ],
    queryFn: () => documentApi.list(organizationId, type, applicationId, after),
  });
  const canUpload =
    (type === DocumentType.POLICY
      ? ["owner", "admin"]
      : ["owner", "admin", "analyst"]
    ).includes(role) && type === DocumentType.POLICY;
  const [form] = Form.useForm();
  const upload = useMutation({
    mutationFn: async (values: {
      title: string;
      documentType?: string;
      policyKey?: string;
      policyVersion?: string;
      productCode?: string;
    }) => {
      if (!file) throw new Error("Choose the original document");
      setProgress(0);
      const metadata = await documentFileMetadata(file, type);
      const input: NewDocument = {
        ...metadata,
        type,
        title: values.title,
        ...(type === DocumentType.POLICY
          ? {
              documentType: DocumentType.POLICY,
              policyKey: values.policyKey,
              policyVersion: values.policyVersion,
              productCode: values.productCode,
            }
          : { documentType: values.documentType!, applicationId }),
      };
      const fingerprint = JSON.stringify(input);
      if (attempt.current?.fingerprint !== fingerprint)
        attempt.current = { fingerprint, key: crypto.randomUUID() };
      const reserved = await documentApi.reserve(
        organizationId,
        input,
        attempt.current.key,
      );
      const saved =
        reserved.status === "UPLOADED"
          ? reserved
          : await documentApi.upload(
              organizationId,
              reserved.id,
              file,
              setProgress,
              reserved.upload!,
            );
      setProgress(100);
      return saved;
    },
    onSuccess: async () => {
      await client.invalidateQueries({
        queryKey: ["underwriting", subject, organizationId, "documents"],
      });
    },
  });
  return (
    <Card
      title={
        type === DocumentType.POLICY
          ? "Organization policy documents"
          : "Borrower documents"
      }
    >
      <Space direction="vertical" size="middle" style={{ width: "100%" }}>
        <Typography.Paragraph type="secondary">
          Original documents are private. Uploading does not verify financial
          values or activate a lending policy.
        </Typography.Paragraph>
        {capabilities.isPending ? (
          <Spin />
        ) : capabilities.isError ? (
          <Alert
            type="error"
            message="Document storage status could not be checked"
            action={
              <Button onClick={() => void capabilities.refetch()}>Retry</Button>
            }
          />
        ) : (
          capabilities.data.storage === "not_configured" && (
            <Alert
              type="info"
              message="Document uploads are not configured yet"
              description="Your administrator must connect private document storage before files can be uploaded."
            />
          )
        )}
        {canUpload && (
          <Form
            form={form}
            layout="vertical"
            initialValues={{ documentType: "bank_statement" }}
            onFinish={(values) => upload.mutate(values)}
            disabled={
              capabilities.data?.storage !== "configured" || upload.isPending
            }
          >
            <Form.Item
              label="Document title"
              name="title"
              rules={[{ required: true, max: 200 }]}
            >
              <Input />
            </Form.Item>
            {type === DocumentType.POLICY ? (
              <>
                <Form.Item
                  label="Policy identifier"
                  name="policyKey"
                  rules={[{ required: true, max: 100 }]}
                >
                  <Input />
                </Form.Item>
                <Form.Item
                  label="Policy version"
                  name="policyVersion"
                  rules={[{ required: true, max: 100 }]}
                >
                  <Input />
                </Form.Item>
                <Form.Item
                  label="Loan product code"
                  name="productCode"
                  rules={[{ required: true, max: 100 }]}
                >
                  <Input />
                </Form.Item>
              </>
            ) : (
              <Form.Item
                label="Document type"
                name="documentType"
                rules={[{ required: true }]}
              >
                <Select
                  options={[
                    "bank_statement",
                    "loan_history",
                    "loan_schedule",
                    "credit_bureau",
                    "income_statement",
                    "balance_sheet",
                    "profit_loss",
                    "tax_return",
                    "gst_return",
                    "other",
                  ].map((value) => ({
                    value,
                    label: value.replaceAll("_", " "),
                  }))}
                />
              </Form.Item>
            )}
            <Form.Item
              label="Original file"
              extra={
                type === DocumentType.POLICY
                  ? "PDF · up to 20 MB"
                  : "PDF, PNG, JPEG or CSV · up to 20 MB"
              }
            >
              <input
                aria-label={
                  type === DocumentType.POLICY
                    ? "Choose policy document"
                    : "Choose borrower document"
                }
                type="file"
                accept={
                  type === DocumentType.POLICY
                    ? ".pdf"
                    : ".pdf,.png,.jpg,.jpeg,.csv"
                }
                disabled={
                  capabilities.data?.storage !== "configured" ||
                  upload.isPending
                }
                onChange={(event) => {
                  setFile(event.target.files?.[0]);
                  upload.reset();
                  setProgress(0);
                }}
              />
            </Form.Item>
            <Button
              type="primary"
              htmlType="submit"
              loading={upload.isPending}
              disabled={!file}
            >
              Upload original
            </Button>
          </Form>
        )}
        {upload.isPending && <Progress percent={progress} status="active" />}
        {upload.isError && (
          <Alert
            type="error"
            role="alert"
            message={errorMessage(upload.error)}
            description="Keep the same original and metadata to retry safely."
          />
        )}
        {upload.isSuccess && (
          <Alert
            type="success"
            message="Original saved privately"
            description="Extraction, verification and policy approval have not run yet."
          />
        )}
        {documents.isError ? (
          <Alert
            type="error"
            message="Documents could not be loaded"
            action={
              <Button onClick={() => void documents.refetch()}>Retry</Button>
            }
          />
        ) : (
          <Table
            rowKey="id"
            loading={documents.isPending}
            dataSource={documents.data?.attachments ?? []}
            pagination={false}
            scroll={{ x: 760 }}
            columns={[
              {
                title: "Document",
                dataIndex: "title",
                render: (title: string, row: UploadedDocument) => (
                  <Space direction="vertical">
                    <Typography.Text strong>{title}</Typography.Text>
                    <Typography.Text type="secondary">
                      {row.fileName} · {(row.byteSize / 1024).toFixed(1)} KB
                    </Typography.Text>
                    {type === DocumentType.POLICY && (
                      <Typography.Text>
                        {row.productCode} · {row.policyVersion}
                      </Typography.Text>
                    )}
                  </Space>
                ),
              },
              {
                title: "Status",
                dataIndex: "status",
                render: (status: string) => (
                  <Space direction="vertical">
                    <Tag color={status === "UPLOADED" ? "blue" : "orange"}>
                      {status === "UPLOADED"
                        ? "Original stored"
                        : "Awaiting upload"}
                    </Tag>
                    <Typography.Text type="secondary">
                      Unprocessed · unverified
                    </Typography.Text>
                  </Space>
                ),
              },
              {
                title: "Recorded",
                dataIndex: "createdAt",
                render: (value: string) => formatDateTime(value),
              },
              {
                title: "Original",
                render: (_value: unknown, row: UploadedDocument) => (
                  <DocumentDownload
                    organizationId={organizationId}
                    document={row}
                  />
                ),
              },
            ]}
          />
        )}
        <Space>
          {after && (
            <Button onClick={() => setAfter(undefined)}>First page</Button>
          )}
          {documents.data?.nextCursor && (
            <Button onClick={() => setAfter(documents.data!.nextCursor!)}>
              Next page
            </Button>
          )}
        </Space>
      </Space>
    </Card>
  );
};
