import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Empty,
  Form,
  Input,
  List,
  Select,
  Space,
  Table,
  Typography,
} from "antd";

import api, {
  workbenchError,
  workbenchPreview,
} from "@src/services/credit-workbench.service";
import { RequestState, Status } from "@src/shared/components/workbenchUi";
import { openWorkbenchDownload } from "@src/shared/utils/workbench-download";
import type { AssessmentSelection } from "@src/types/credit-workbench.types";
import type { ReviewFormValues } from "@src/types/workbench-ui.types";

const AssessmentReview = ({
  applicationId,
  assessmentId,
}: AssessmentSelection) => {
  const cache = useQueryClient();
  const selection = { applicationId, assessmentId };
  const [beforeRevision, setBeforeRevision] = useState<number>();
  const [requestKey, setRequestKey] = useState(() => crypto.randomUUID());
  const [form] = Form.useForm<ReviewFormValues>();
  const review = useQuery({
    queryKey: ["cw", "review", applicationId, assessmentId],
    queryFn: () => api.review(selection),
    enabled: !workbenchPreview,
  });
  const history = useQuery({
    queryKey: ["cw", "review-events", assessmentId, beforeRevision],
    queryFn: () => api.reviewEvents({ ...selection, beforeRevision }),
    enabled: !workbenchPreview,
  });
  const reports = useQuery({
    queryKey: ["cw", "reports", assessmentId],
    queryFn: () => api.reports(selection),
    enabled: !workbenchPreview,
  });
  const action = useMutation({
    mutationFn: api.reviewAction,
    onSuccess: async () => {
      setBeforeRevision(undefined);
      setRequestKey(crypto.randomUUID());
      form.resetFields();
      await cache.invalidateQueries({
        queryKey: ["cw", "review", applicationId, assessmentId],
      });
      await cache.invalidateQueries({
        queryKey: ["cw", "review-events", assessmentId],
      });
    },
  });
  const evaluate = useMutation({
    mutationFn: api.evaluateRules,
    onSuccess: async () => {
      await cache.invalidateQueries({
        queryKey: ["cw", "review", applicationId, assessmentId],
      });
    },
  });
  const generate = useMutation({
    mutationFn: api.createReport,
    onSuccess: async () => {
      await cache.invalidateQueries({
        queryKey: ["cw", "reports", assessmentId],
      });
    },
  });
  const download = useMutation({
    mutationFn: api.reportDownload,
    onSuccess: openWorkbenchDownload,
  });
  const bundle = review.data;
  const finalized = ["approved", "rejected"].includes(
    bundle?.review.state ?? "",
  );
  return (
    <div className="cw-stack">
      <RequestState
        loading={review.isFetching}
        error={review.error}
        retry={() => void review.refetch()}
      />
      {bundle?.warnings.map((warning) => (
        <Alert
          key={warning}
          type="warning"
          showIcon
          message={warning.toLowerCase().replaceAll("_", " ")}
        />
      ))}
      <Card
        title="Approved policy checks"
        extra={
          <Button
            disabled={workbenchPreview || !bundle}
            loading={evaluate.isPending}
            onClick={() => evaluate.mutate(selection)}
          >
            Evaluate approved rules
          </Button>
        }
      >
        {evaluate.isError && (
          <Alert type="error" message={workbenchError(evaluate.error)} />
        )}
        {bundle?.evaluation?.result ? (
          <>
            <Space>
              <Status value={bundle.evaluation.result.status} />
              <Typography.Text>
                Score: {bundle.evaluation.result.score ?? "Not available"} /{" "}
                {bundle.evaluation.result.maximumScore}
              </Typography.Text>
            </Space>
            <Table
              className="cw-section"
              rowKey="ruleId"
              pagination={false}
              dataSource={bundle.evaluation.result.results}
              scroll={{ x: 600 }}
              columns={[
                { title: "Metric", dataIndex: "metric" },
                { title: "Observed", dataIndex: "observedValue" },
                {
                  title: "Approved threshold",
                  render: (_, row) =>
                    `${row.operator} ${row.threshold} ${row.unit}`,
                },
                {
                  title: "Outcome",
                  render: (_, row) => <Status value={row.outcome} />,
                },
                {
                  title: "Source",
                  render: (_, row) => (
                    <details>
                      <summary>View exact clause</summary>
                      <div className="cw-source">{row.source.quote}</div>
                    </details>
                  ),
                },
              ]}
            />
          </>
        ) : (
          <Empty description="Scoring is not configured or has not been evaluated" />
        )}
      </Card>
      <Card
        title="Record human review"
        extra={<Status value={bundle?.review.state ?? "open"} />}
      >
        <p>
          Human review is distinct from agent findings. Recorded final outcomes
          cannot be overwritten.
        </p>
        <Form
          form={form}
          layout="vertical"
          disabled={action.isPending || !bundle}
          initialValues={{ action: "note", acknowledgeLimitations: false }}
          onValuesChange={() => {
            if (!action.isPending) {
              setRequestKey(crypto.randomUUID());
              action.reset();
            }
          }}
          onFinish={(values: ReviewFormValues) => {
            if (bundle)
              action.mutate({
                ...selection,
                ...values,
                expectedRevision: bundle.review.revision,
                requestKey,
              });
          }}
        >
          <Form.Item name="action" label="Action" rules={[{ required: true }]}>
            <Select
              options={(finalized
                ? ["note"]
                : [
                    "note",
                    "submit",
                    "request_evidence",
                    ...(bundle?.review.state === "submitted"
                      ? ["approve", "reject"]
                      : []),
                  ]
              ).map((value) => ({ value, label: value.replaceAll("_", " ") }))}
            />
          </Form.Item>
          <Form.Item
            name="reason"
            label="Reason / analyst note"
            rules={[{ required: true, min: 20, max: 4000 }]}
          >
            <Input.TextArea
              rows={4}
              placeholder="Explain the evidence reviewed, the outcome and any outstanding limitations."
            />
          </Form.Item>
          <Form.Item name="acknowledgeLimitations" valuePropName="checked">
            <Checkbox>
              I have reviewed and acknowledge the recorded limitations.
            </Checkbox>
          </Form.Item>
          {action.isError && (
            <Alert type="error" message={workbenchError(action.error)} />
          )}
          <Button
            type="primary"
            htmlType="submit"
            disabled={workbenchPreview || !bundle}
            loading={action.isPending}
          >
            Record review action
          </Button>
        </Form>
      </Card>
      <Card title="Review history">
        <RequestState
          loading={history.isFetching}
          error={history.error}
          retry={() => void history.refetch()}
        />
        <List
          dataSource={history.data?.events ?? []}
          locale={{ emptyText: "No review actions recorded" }}
          renderItem={(event) => (
            <List.Item>
              <div>
                <Space>
                  <Status value={event.action} />
                  <span className="cw-muted">
                    Revision {event.revision} ·{" "}
                    {new Date(event.createdAt).toLocaleString()}
                  </span>
                </Space>
                <p>{event.reason}</p>
                <span className="cw-muted">
                  Recorded by {event.actorSubject}
                </span>
              </div>
            </List.Item>
          )}
        />
        <Space>
          <Button
            disabled={!beforeRevision}
            onClick={() => setBeforeRevision(undefined)}
          >
            Latest
          </Button>
          <Button
            disabled={!history.data?.nextCursor}
            onClick={() =>
              setBeforeRevision(history.data?.nextCursor ?? undefined)
            }
          >
            Older actions
          </Button>
        </Space>
      </Card>
      <Card
        title="Reviewed assessment reports"
        extra={
          <Button
            disabled={workbenchPreview || !bundle?.review.decision}
            loading={generate.isPending}
            onClick={() =>
              generate.mutate(
                generate.isError && generate.variables
                  ? generate.variables
                  : { ...selection, requestKey: crypto.randomUUID() },
              )
            }
          >
            Generate report
          </Button>
        }
      >
        <p className="cw-muted">
          Versioned, printable HTML from the recorded human decision and its
          preserved evidence. A final review is required.
        </p>
        <RequestState
          loading={reports.isFetching}
          error={reports.error}
          retry={() => void reports.refetch()}
        />
        {(generate.error || download.error) && (
          <Alert
            type="error"
            message={workbenchError(generate.error ?? download.error)}
          />
        )}
        <Table
          rowKey="id"
          pagination={false}
          dataSource={reports.data ?? []}
          columns={[
            { title: "Version", dataIndex: "version" },
            {
              title: "Status",
              render: (_, row) => <Status value={row.status} />,
            },
            {
              title: "Created",
              render: (_, row) => new Date(row.createdAt).toLocaleString(),
            },
            {
              title: "",
              render: (_, row) => (
                <Button
                  type="link"
                  disabled={row.status !== "ready"}
                  loading={download.isPending}
                  onClick={() =>
                    download.mutate({ ...selection, reportId: row.id })
                  }
                >
                  Download report
                </Button>
              ),
            },
          ]}
        />
      </Card>
    </div>
  );
};
export default AssessmentReview;
