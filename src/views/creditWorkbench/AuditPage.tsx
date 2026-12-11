import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Drawer,
  Empty,
  Input,
  Select,
  Space,
  Table,
} from "antd";
import { Link } from "react-router-dom";

import api, { workbenchPreview } from "@src/services/credit-workbench.service";
import { PREVIEW_APPLICATIONS } from "@src/constants/workbench.constants";
import {
  PageHeading,
  RequestState,
  Status,
} from "@src/shared/components/workbenchUi";
import type { ReviewEvent } from "@src/types/credit-workbench.types";

const AuditPage = () => {
  const [applicationId, setApplicationId] = useState<string>();
  const [assessmentId, setAssessmentId] = useState<string>();
  const [after, setAfter] = useState<string>();
  const [beforeRevision, setBeforeRevision] = useState<number>();
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState<ReviewEvent>();
  const applications = useQuery({
    queryKey: ["cw", "applications", after],
    queryFn: () => api.applications({ after }),
    enabled: !workbenchPreview,
  });
  const records = workbenchPreview
    ? PREVIEW_APPLICATIONS
    : (applications.data?.applications ?? []);
  const assessments = useQuery({
    queryKey: ["cw", "assessments", applicationId],
    queryFn: () => {
      if (!applicationId) throw new Error("Select an application");
      return api.assessments({ applicationId });
    },
    enabled: !workbenchPreview && Boolean(applicationId),
  });
  const selectedAssessment = assessmentId ?? assessments.data?.[0]?.id;
  const history = useQuery({
    queryKey: ["cw", "review-events", selectedAssessment, beforeRevision],
    queryFn: () => {
      if (!applicationId || !selectedAssessment)
        throw new Error("Select an assessment");
      return api.reviewEvents({
        applicationId,
        assessmentId: selectedAssessment,
        beforeRevision,
      });
    },
    enabled: !workbenchPreview && Boolean(applicationId && selectedAssessment),
  });
  const events = (history.data?.events ?? []).filter((event) =>
    `${event.action} ${event.actorSubject} ${event.reason}`
      .toLowerCase()
      .includes(filter.toLowerCase()),
  );
  return (
    <>
      <PageHeading
        eyebrow="PRESERVED DECISION HISTORY"
        title="Review audit"
        description="Trace recorded human actions to the assessment, calculation and rule evaluation they reviewed."
      />
      <Alert
        type="info"
        showIcon
        message="Review actions only"
        description="This screen shows preserved review history. Other backend audit categories are not currently exposed here."
      />
      <Card className="cw-section">
        <div className="cw-toolbar">
          <Space wrap>
            <Select
              aria-label="Audit application"
              style={{ minWidth: 260 }}
              value={applicationId}
              placeholder="Select an application"
              options={records.map((record) => ({
                value: record.id,
                label: record.borrowerName,
              }))}
              onChange={(value) => {
                setApplicationId(value);
                setAssessmentId(undefined);
                setBeforeRevision(undefined);
                setSelected(undefined);
              }}
            />
            <Select
              aria-label="Audit assessment"
              style={{ minWidth: 260 }}
              disabled={!applicationId || workbenchPreview}
              value={selectedAssessment}
              placeholder="Select a preserved assessment"
              options={(assessments.data ?? []).map((record) => ({
                value: record.id,
                label: `${new Date(record.createdAt).toLocaleString()} · ${record.status}`,
              }))}
              onChange={(value) => {
                setAssessmentId(value);
                setBeforeRevision(undefined);
                setSelected(undefined);
              }}
            />
          </Space>
          <Space>
            <Button
              disabled={!after}
              onClick={() => {
                setAfter(undefined);
                setApplicationId(undefined);
                setAssessmentId(undefined);
                setBeforeRevision(undefined);
              }}
            >
              First application page
            </Button>
            <Button
              disabled={!applications.data?.nextCursor}
              onClick={() => {
                setAfter(applications.data?.nextCursor ?? undefined);
                setApplicationId(undefined);
                setAssessmentId(undefined);
                setBeforeRevision(undefined);
              }}
            >
              More applications
            </Button>
          </Space>
        </div>
        <RequestState
          loading={
            applications.isFetching ||
            assessments.isFetching ||
            history.isFetching
          }
          error={applications.error ?? assessments.error ?? history.error}
          retry={() => {
            void applications.refetch();
            if (applicationId) void assessments.refetch();
            if (selectedAssessment) void history.refetch();
          }}
        />
        <Input.Search
          className="cw-section"
          style={{ maxWidth: 420, marginBottom: 24 }}
          aria-label="Filter loaded audit events"
          placeholder="Filter loaded actions, actors or notes"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
        />
        <Table
          rowKey="id"
          dataSource={events}
          pagination={false}
          scroll={{ x: 720 }}
          locale={{
            emptyText: (
              <Empty
                description={
                  selectedAssessment
                    ? "No review events on this page"
                    : "Select an application and assessment"
                }
              />
            ),
          }}
          columns={[
            { title: "Revision", dataIndex: "revision" },
            {
              title: "Action",
              render: (_, event) => <Status value={event.action} />,
            },
            { title: "Recorded by", dataIndex: "actorSubject" },
            {
              title: "When",
              render: (_, event) => new Date(event.createdAt).toLocaleString(),
            },
            {
              title: "",
              render: (_, event) => (
                <Button type="link" onClick={() => setSelected(event)}>
                  Inspect action
                </Button>
              ),
            },
          ]}
        />
        <Space className="cw-section" wrap>
          <Button
            disabled={!beforeRevision}
            onClick={() => setBeforeRevision(undefined)}
          >
            Latest events
          </Button>
          <Button
            disabled={!history.data?.nextCursor}
            onClick={() =>
              setBeforeRevision(history.data?.nextCursor ?? undefined)
            }
          >
            Older events
          </Button>
          {applicationId && selectedAssessment && (
            <Link
              to={`/applications/${applicationId}?tab=review&assessment=${selectedAssessment}`}
            >
              Open this assessment’s review →
            </Link>
          )}
        </Space>
        <p className="cw-muted">
          History is paginated. Filtering applies only to the loaded page;
          assessment selection lists the latest backend-provided runs.
        </p>
      </Card>
      <Drawer
        title="Recorded human action"
        width={620}
        open={Boolean(selected)}
        onClose={() => setSelected(undefined)}
      >
        {selected && (
          <>
            <Descriptions
              column={1}
              items={[
                {
                  key: "action",
                  label: "Action",
                  children: <Status value={selected.action} />,
                },
                {
                  key: "state",
                  label: "State after action",
                  children: <Status value={selected.stateAfter} />,
                },
                {
                  key: "revision",
                  label: "Review revision",
                  children: selected.revision,
                },
                {
                  key: "actor",
                  label: "Recorded by",
                  children: selected.actorSubject,
                },
                {
                  key: "date",
                  label: "Recorded at",
                  children: new Date(selected.createdAt).toLocaleString(),
                },
                {
                  key: "app",
                  label: "Application revision",
                  children: selected.applicationRevision ?? "Not returned",
                },
                {
                  key: "metric",
                  label: "Metric snapshot",
                  children:
                    selected.metricRunId ?? "No metric snapshot recorded",
                },
                {
                  key: "rules",
                  label: "Rule evaluation",
                  children:
                    selected.ruleEvaluationId ?? "No evaluation recorded",
                },
                {
                  key: "ack",
                  label: "Limitations acknowledged",
                  children: selected.acknowledgedLimitations ? "Yes" : "No",
                },
              ]}
            />
            <h3>Reason / note</h3>
            <p style={{ whiteSpace: "pre-wrap" }}>{selected.reason}</p>
            {selected.warnings?.map((warning) => (
              <Alert
                className="cw-section"
                key={warning}
                type="warning"
                message={warning.replaceAll("_", " ").toLowerCase()}
              />
            ))}
          </>
        )}
      </Drawer>
    </>
  );
};
export default AuditPage;
