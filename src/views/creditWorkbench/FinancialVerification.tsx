import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  Form,
  Input,
  List,
  Row,
  Select,
  Space,
  Table,
  Typography,
} from "antd";

import api, {
  workbenchError,
  workbenchPreview,
} from "@src/services/credit-workbench.service";
import { FINANCIAL_INPUT_LABELS } from "@src/constants/financial-verification.constants";
import { RequestState, Status } from "@src/shared/components/workbenchUi";
import { financialSourceChoices } from "@src/shared/utils/financial-source";
import { openWorkbenchDownload } from "@src/shared/utils/workbench-download";
import type {
  ApplicationSelection,
  MetricInput,
} from "@src/types/credit-workbench.types";
import type { VerificationValues } from "@src/types/financial-verification.types";

const FinancialVerification = ({ applicationId }: ApplicationSelection) => {
  const cache = useQueryClient();
  const [documentId, setDocumentId] = useState<string>();
  const [extractionId, setExtractionId] = useState<string>();
  const [pageNumber, setPageNumber] = useState<number>();
  const [form] = Form.useForm<VerificationValues>();
  const documents = useQuery({
    queryKey: ["cw", "evidence", applicationId],
    queryFn: () => api.documents({ type: "borrower", applicationId }),
    enabled: !workbenchPreview,
  });
  const selectedDocument = documents.data?.attachments.find(
    (document) => document.id === documentId,
  );
  const extractions = useQuery({
    queryKey: ["cw", "borrower-extractions", documentId],
    queryFn: () => {
      if (!documentId) throw new Error("Select a statement");
      return api.borrowerExtractions({ id: documentId });
    },
    enabled: !workbenchPreview && Boolean(documentId),
    refetchInterval: (query) =>
      query.state.data?.some((record) =>
        ["PENDING", "PROCESSING"].includes(record.status),
      )
        ? 3000
        : false,
  });
  const extraction = extractions.data?.find(
    (record) => record.id === (extractionId ?? extractions.data?.[0]?.id),
  );
  const artifact = extraction?.normalized;
  const source = useQuery({
    queryKey: [
      "cw",
      "statement-source",
      documentId,
      extraction?.id,
      artifact?.expiresAt,
    ],
    queryFn: () => {
      if (!selectedDocument || !artifact)
        throw new Error("No processed statement source is available");
      return api.statementSource({
        documentId: selectedDocument.id,
        sourceSha256: selectedDocument.sha256,
        artifact,
      });
    },
    enabled: !workbenchPreview && Boolean(selectedDocument && artifact),
  });
  const page = source.data?.pages.find(
    (page) =>
      page.pageNumber === (pageNumber ?? source.data?.pages[0]?.pageNumber),
  );
  const choices = financialSourceChoices({ page });
  const choiceById = new Map(choices.map((choice) => [choice.id, choice]));
  const save = useMutation({
    mutationFn: api.calculate,
    onSuccess: async () => {
      await cache.invalidateQueries({
        queryKey: ["cw", "metrics", applicationId],
      });
    },
  });
  const processStatement = useMutation({
    mutationFn: api.startBorrowerExtraction,
    onSuccess: async () => {
      await cache.invalidateQueries({
        queryKey: ["cw", "borrower-extractions", documentId],
      });
    },
  });
  const download = useMutation({
    mutationFn: api.documentDownload,
    onSuccess: openWorkbenchDownload,
  });
  const submit = (values: VerificationValues) => {
    if (!documentId || !extraction || !source.data) return;
    if (
      !values.inputs?.length ||
      new Set(values.inputs.map((input) => input.type)).size !==
        values.inputs.length
    ) {
      form.setFields([
        {
          name: "verificationReason",
          errors: [
            "Choose between one and five different financial categories",
          ],
        },
      ]);
      return;
    }
    const inputs: MetricInput[] = [];
    for (const item of values.inputs) {
      const choice = choiceById.get(item.sourceId);
      if (!choice) {
        form.setFields([
          {
            name: "verificationReason",
            errors: ["Select each amount from the current source page"],
          },
        ]);
        return;
      }
      if (
        item.type !== "operating_income" &&
        choice.amountPaise.startsWith("-")
      ) {
        form.setFields([
          {
            name: "verificationReason",
            errors: [
              "This financial category requires a nonnegative source amount",
            ],
          },
        ]);
        return;
      }
      inputs.push({
        type: item.type,
        amountPaise: choice.amountPaise,
        documentId,
        extractionId: extraction.id,
        page: choice.page,
        elementId: choice.elementId,
        quote: choice.quote,
      });
    }
    save.mutate({
      applicationId,
      calculation: {
        period: values.period,
        verificationReason: values.verificationReason,
        inputs,
      },
    });
  };
  return (
    <Card title="Verify financial figures">
      <Typography.Paragraph type="secondary">
        Select exact source amounts and confirm what they represent. A bank
        credit is not automatically income. DTI, DSCR and net cash flow are
        calculated by the backend after verification.
      </Typography.Paragraph>
      <Alert
        type="info"
        showIcon
        message="Verify the source, classification and monthly period"
        description="Missing figures should remain missing. Do not substitute an assumed amount. New calculations do not change a previous assessment’s saved snapshot."
      />
      <RequestState
        loading={documents.isFetching}
        error={documents.error}
        retry={() => void documents.refetch()}
      />
      <Row gutter={[24, 24]} className="cw-section">
        <Col xs={24} xl={11}>
          <Space direction="vertical" style={{ width: "100%" }} size="middle">
            <Select
              aria-label="Statement document"
              style={{ width: "100%" }}
              placeholder="Select a stored bank statement"
              value={documentId}
              disabled={workbenchPreview || save.isPending}
              options={(documents.data?.attachments ?? [])
                .filter(
                  (document) =>
                    document.documentType === "bank_statement" &&
                    document.status === "UPLOADED",
                )
                .map((document) => ({
                  value: document.id,
                  label: document.title,
                }))}
              onChange={(value) => {
                setDocumentId(value);
                setExtractionId(undefined);
                setPageNumber(undefined);
                form.resetFields();
                save.reset();
              }}
            />
            <RequestState
              loading={extractions.isFetching || source.isFetching}
              error={extractions.error ?? source.error}
              retry={() => void extractions.refetch()}
            />
            {documentId && (
              <Select
                aria-label="Processed source version"
                style={{ width: "100%" }}
                placeholder="Select a processed source"
                value={extraction?.id}
                disabled={save.isPending}
                options={(extractions.data ?? []).map((record) => ({
                  value: record.id,
                  label: record.status.replaceAll("_", " "),
                  disabled: !record.normalized,
                }))}
                onChange={(value) => {
                  setExtractionId(value);
                  setPageNumber(undefined);
                  form.resetFields();
                  save.reset();
                }}
              />
            )}
            <Button
              disabled={
                workbenchPreview ||
                !selectedDocument ||
                ["PENDING", "PROCESSING", "REVIEW_REQUIRED"].includes(
                  extraction?.status ?? "",
                )
              }
              loading={processStatement.isPending}
              onClick={() =>
                documentId && processStatement.mutate({ id: documentId })
              }
            >
              {extraction?.status === "FAILED"
                ? "Retry extraction"
                : "Process statement"}
            </Button>
            {processStatement.isError && (
              <Alert
                type="error"
                message={workbenchError(processStatement.error)}
              />
            )}
            {extraction && <Status value={extraction.status} />}
            {source.data ? (
              <>
                <Space wrap>
                  <Select
                    aria-label="Statement page"
                    value={page?.pageNumber}
                    disabled={save.isPending}
                    options={source.data.pages.map((page) => ({
                      value: page.pageNumber,
                      label: `Page ${page.pageNumber}`,
                    }))}
                    onChange={(value) => {
                      setPageNumber(value);
                      form.resetFields();
                      save.reset();
                    }}
                  />
                  <Button
                    loading={download.isPending}
                    onClick={() =>
                      documentId && download.mutate({ id: documentId })
                    }
                  >
                    Open original statement
                  </Button>
                </Space>
                <List
                  size="small"
                  bordered
                  dataSource={page?.elements ?? []}
                  renderItem={(element) => (
                    <List.Item>
                      <div style={{ width: "100%" }}>
                        {element.table ? (
                          <Table
                            rowKey="blockId"
                            size="small"
                            pagination={false}
                            dataSource={element.table.cells}
                            scroll={{ x: 400 }}
                            columns={[
                              { title: "Row", dataIndex: "row" },
                              { title: "Column", dataIndex: "column" },
                              { title: "Source value", dataIndex: "text" },
                            ]}
                          />
                        ) : (
                          <p style={{ whiteSpace: "pre-wrap" }}>
                            {element.text}
                          </p>
                        )}
                        <small className="cw-muted">
                          Extraction confidence:{" "}
                          {element.confidence === null
                            ? "Not available"
                            : `${element.confidence}%`}
                        </small>
                      </div>
                    </List.Item>
                  )}
                />
              </>
            ) : (
              <Empty description="Select a processed bank statement to inspect its source" />
            )}
            {download.isError && (
              <Alert type="error" message={workbenchError(download.error)} />
            )}
          </Space>
        </Col>
        <Col xs={24} xl={13}>
          <Form
            form={form}
            layout="vertical"
            disabled={workbenchPreview || !source.data || save.isPending}
            onFinish={submit}
            initialValues={{ inputs: [{}] }}
            onValuesChange={() => save.reset()}
          >
            <Form.Item
              name="period"
              label="Monthly period being verified"
              rules={[
                {
                  required: true,
                  pattern: /^\d{4}-(0[1-9]|1[0-2])$/,
                  message: "Choose a valid month",
                },
              ]}
            >
              <Input type="month" />
            </Form.Item>
            <Form.List name="inputs">
              {(fields, { add, remove }) => (
                <>
                  <Space
                    direction="vertical"
                    size="middle"
                    style={{ width: "100%" }}
                  >
                    {fields.map((field) => (
                      <Card
                        size="small"
                        key={field.key}
                        title={`Financial figure ${field.name + 1}`}
                        extra={
                          <Button
                            type="text"
                            disabled={save.isPending}
                            onClick={() => remove(field.name)}
                          >
                            Remove
                          </Button>
                        }
                      >
                        <Form.Item
                          name={[field.name, "type"]}
                          label="What does this source figure establish?"
                          rules={[{ required: true }]}
                        >
                          <Select options={FINANCIAL_INPUT_LABELS} />
                        </Form.Item>
                        <Form.Item
                          name={[field.name, "sourceId"]}
                          label="Exact amount from the selected source page"
                          rules={[{ required: true }]}
                        >
                          <Select
                            showSearch
                            optionFilterProp="label"
                            placeholder="Choose a source amount"
                            options={choices.map((choice) => ({
                              value: choice.id,
                              label: choice.label,
                            }))}
                          />
                        </Form.Item>
                      </Card>
                    ))}
                  </Space>
                  <Button
                    className="cw-section"
                    type="dashed"
                    disabled={
                      fields.length >= 5 ||
                      workbenchPreview ||
                      !source.data ||
                      save.isPending
                    }
                    onClick={() => add()}
                  >
                    + Add another verified figure
                  </Button>
                </>
              )}
            </Form.List>
            <Form.Item
              className="cw-section"
              name="verificationReason"
              label="Verification notes"
              rules={[{ required: true, min: 10, max: 1000 }]}
            >
              <Input.TextArea
                rows={4}
                placeholder="Explain the classification, period, completeness and source checks."
              />
            </Form.Item>
            {save.isError && (
              <Alert type="error" message={workbenchError(save.error)} />
            )}
            {save.isSuccess && (
              <Alert
                type="success"
                message="Verified calculation saved"
                description="Start a new investigation to use these figures. Previous assessments keep their original snapshot."
              />
            )}
            <Button
              className="cw-section"
              type="primary"
              htmlType="submit"
              disabled={workbenchPreview || !source.data}
              loading={save.isPending}
            >
              Confirm figures and calculate metrics
            </Button>
          </Form>
        </Col>
      </Row>
    </Card>
  );
};
export default FinancialVerification;
