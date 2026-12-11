import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Card,
  Col,
  Descriptions,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
} from "antd";
import { Link } from "react-router-dom";

import api, { workbenchPreview } from "@src/services/credit-workbench.service";
import {
  PageHeading,
  RequestState,
  Status,
} from "@src/shared/components/workbenchUi";
import type { QueueStateInput } from "@src/types/operations-ui.types";

const stageLabels: Record<string, string> = {
  PROCESS_POLICY_DOCUMENT: "Policy extraction",
  CHUNK_POLICY_DOCUMENT: "Policy preparation",
  EMBED_POLICY_CHUNKS: "Policy indexing",
  PROCESS_BORROWER_DOCUMENT: "Statement extraction",
  ASSESS_LOAN_APPLICATION: "Credit assessment",
};
const OperationsPage = () => {
  const [state, setState] = useState<QueueStateInput["state"]>("failed");
  const readiness = useQuery({
    queryKey: ["cw", "dependencies"],
    queryFn: api.dependencyStatus,
    enabled: !workbenchPreview,
  });
  const jobs = useQuery({
    queryKey: ["cw", "queue", state],
    queryFn: () => api.queueActivity({ state }),
    enabled: !workbenchPreview,
  });
  const available = readiness.data?.status === "ok";
  return (
    <>
      <PageHeading
        eyebrow="PROCESSING VISIBILITY"
        title="Operations"
        description="Inspect dependency availability and recent processing activity without exposing job payloads or credentials."
        action={
          <Button
            disabled={workbenchPreview}
            loading={readiness.isFetching || jobs.isFetching}
            onClick={() => {
              void readiness.refetch();
              void jobs.refetch();
            }}
          >
            Refresh status
          </Button>
        }
      />
      <RequestState
        loading={readiness.isFetching}
        error={readiness.error}
        retry={() => void readiness.refetch()}
      />
      <Row gutter={[16, 16]} className="cw-stat-row">
        <Col xs={24} md={8}>
          <Card>
            <Typography.Text type="secondary">Dependencies</Typography.Text>
            <h2>
              <Tag
                color={
                  !readiness.data ? "default" : available ? "green" : "gold"
                }
              >
                {!readiness.data
                  ? "Not checked"
                  : available
                    ? "Available"
                    : "Unavailable"}
              </Tag>
            </h2>
            <Descriptions
              column={1}
              items={[
                {
                  key: "db",
                  label: "Database",
                  children: readiness.data?.database ?? "Not checked",
                },
                {
                  key: "queue",
                  label: "Queue",
                  children: readiness.data?.queue ?? "Not checked",
                },
              ]}
            />
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card>
            <Statistic
              title={`Visible ${state} jobs`}
              value={jobs.data?.jobs.length ?? "—"}
            />
            <span className="cw-muted">Current returned sample only</span>
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card>
            <Statistic
              title="Queue entries sampled"
              value={jobs.data?.scanned ?? "—"}
            />
            <span className="cw-muted">At most 100 entries per state</span>
          </Card>
        </Col>
      </Row>
      <Alert
        type="info"
        showIcon
        message="A queue job can finish with an incomplete investigation"
        description="Inspect the assessment’s individual agent results before treating it as complete. Retry through the relevant document or investigation screen to preserve saved work."
      />
      <Card className="cw-section" title="Recent processing activity">
        <div className="cw-toolbar">
          <Select
            aria-label="Processing state"
            value={state}
            style={{ width: 220 }}
            options={["failed", "active", "waiting", "delayed"].map(
              (value) => ({
                value,
                label: value[0]?.toUpperCase() + value.slice(1),
              }),
            )}
            onChange={setState}
          />
          <Space>
            <Link to="/applications">Application workspaces →</Link>
            <Link to="/policies">Policy documents →</Link>
          </Space>
        </div>
        <RequestState
          loading={jobs.isFetching}
          error={jobs.error}
          retry={() => void jobs.refetch()}
        />
        <Table
          rowKey="id"
          dataSource={jobs.data?.jobs ?? []}
          pagination={false}
          scroll={{ x: 720 }}
          locale={{
            emptyText: workbenchPreview
              ? "No live processing data in preview"
              : "No matching jobs in this bounded sample",
          }}
          columns={[
            {
              title: "Workflow",
              render: (_, job) =>
                stageLabels[job.type] ?? job.type.replaceAll("_", " "),
            },
            {
              title: "State",
              render: (_, job) => <Status value={job.state} />,
            },
            { title: "Attempts", dataIndex: "attempts" },
            { title: "Failure code", render: (_, job) => job.errorCode ?? "—" },
            {
              title: "Job reference",
              render: (_, job) => (
                <Typography.Text
                  copyable={{ text: job.id }}
                  ellipsis
                  style={{ maxWidth: 240 }}
                >
                  {job.id}
                </Typography.Text>
              ),
            },
          ]}
        />
        <p className="cw-muted">
          This is not an exhaustive queue report or a billing dashboard.
          Dependency readiness does not verify model credentials or the worker’s
          separate readiness probe.
        </p>
      </Card>
    </>
  );
};
export default OperationsPage;
