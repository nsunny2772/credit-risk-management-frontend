import { useState } from "react";
import {
  Alert,
  Button,
  Card,
  Col,
  Drawer,
  Row,
  Space,
  Spin,
  Table,
  Typography,
} from "antd";
import { Link } from "react-router-dom";

import type { ActivityEvent } from "@src/models/workbench.model";
import {
  useActivity,
  useActivityRecord,
} from "@src/services/workbench.service";
import { useStatementSource } from "@src/services/statement-document.service";
import { AssessmentSummary } from "@src/views/Borrower/AssessmentSummary";
import { CalculationDrawer } from "@src/views/Borrower/CalculationDrawer";
import { Evidence } from "@src/views/Borrower/Evidence";
import { RepaymentFindings } from "@src/views/Borrower/RepaymentFindings";
import { CashFlowFindings } from "@src/views/Borrower/CashFlowFindings";
import { StatementImage } from "@src/views/Borrower/StatementImage";

const labels: Record<string, string> = {
  case_opened: "Review case opened",
  assessment_recorded: "Assessment recorded",
  statement_requested: "Statement requested",
  statement_uploaded: "Original statement uploaded",
  extraction_started: "Document extraction started",
  extraction_succeeded: "Document extraction completed",
  extraction_failed: "Document extraction failed",
  statement_verified: "Statement verified",
  investigation_created: "Investigation created",
  investigation_agent_started: "Agent investigation started",
  investigation_agent_completed: "Agent findings recorded",
  investigation_agent_failed: "Agent investigation failed",
  investigation_follow_up: "Cross-agent follow-up",
  investigation_retry: "Agent retry requested",
  investigation_settled: "Investigation settled",
  investigation_interrupted: "Investigation interrupted",
  investigation_workflow_interrupted: "Workflow interrupted",
};
const sourceKinds = new Set([
  "statement_uploaded",
  "extraction_started",
  "extraction_succeeded",
  "extraction_failed",
  "statement_verified",
]);

export const ActivityLog = ({ caseId }: { caseId?: string }) => {
  const activity = useActivity(caseId);
  const [selected, setSelected] = useState<ActivityEvent | null>(null);
  const [calculation, setCalculation] = useState(false);
  const [recordId, setRecordId] = useState<string | null>(null);
  const record = useActivityRecord(selected);
  const sourceOnly = selected ? sourceKinds.has(selected.kind) : false;
  const source = useStatementSource(
    selected?.caseId ?? "",
    sourceOnly ? selected!.recordId : null,
  );
  return (
    <Card
      title={caseId ? "Case activity" : "Recorded events"}
      extra={
        <Button onClick={() => void activity.refetch()}>
          Refresh activity
        </Button>
      }
    >
      <Typography.Paragraph type="secondary">
        Latest {activity.data?.limit ?? 200} events, newest first. Saved records
        preserve their original evidence.
      </Typography.Paragraph>
      {activity.isError && (
        <Alert
          type="error"
          message="Recorded activity could not be refreshed"
          action={
            <Button onClick={() => void activity.refetch()}>Try again</Button>
          }
        />
      )}
      <Table
        rowKey="id"
        loading={activity.isPending}
        dataSource={activity.data?.events ?? []}
        pagination={{ pageSize: 10 }}
        scroll={{ x: 850 }}
        columns={[
          {
            title: "Recorded at",
            dataIndex: "occurredAt",
            render: (value: string) => new Date(value).toLocaleString(),
          },
          {
            title: "Action",
            render: (_, event) => (
              <Space direction="vertical" size={0}>
                <Typography.Text strong>
                  {labels[event.kind] ?? "Investigation updated"}
                </Typography.Text>
                {typeof event.detail.agent === "string" && (
                  <Typography.Text type="secondary">
                    {event.detail.agent === "repayment"
                      ? "Repayment agent"
                      : "Cash-flow agent"}
                  </Typography.Text>
                )}
              </Space>
            ),
          },
          {
            title: "Borrower / case",
            render: (_, event) => (
              <Link
                to={`/borrowers/${encodeURIComponent(event.borrowerId)}?tab=activity`}
              >
                {event.borrowerId} · {event.caseId}
              </Link>
            ),
          },
          {
            title: "",
            render: (_, event) =>
              event.kind === "assessment_recorded" ||
              event.kind.startsWith("investigation_") ||
              sourceKinds.has(event.kind) ? (
                <Button
                  onClick={() => {
                    setCalculation(false);
                    setRecordId(null);
                    setSelected(event);
                  }}
                >
                  Open recorded evidence
                </Button>
              ) : (
                <Link
                  to={`/borrowers/${encodeURIComponent(event.borrowerId)}?tab=${event.kind === "statement_requested" ? "evidence" : "overview"}`}
                >
                  Open case
                </Link>
              ),
          },
        ]}
      />
      <Drawer
        title={
          selected
            ? (labels[selected.kind] ?? "Recorded investigation state")
            : "Recorded evidence"
        }
        width={1250}
        open={Boolean(selected)}
        onClose={() => {
          setSelected(null);
          setRecordId(null);
          setCalculation(false);
        }}
      >
        {selected && (
          <Typography.Paragraph type="secondary">
            {new Date(selected.occurredAt).toLocaleString()} · {selected.caseId}{" "}
            · Historical recorded evidence
          </Typography.Paragraph>
        )}
        {sourceOnly ? (
          source.isPending ? (
            <Spin />
          ) : source.isError ? (
            <Alert
              type="error"
              message="Original source could not be loaded"
              action={
                <Button onClick={() => void source.refetch()}>Try again</Button>
              }
            />
          ) : (
            source.data && <StatementImage blob={source.data} />
          )
        ) : record.isPending ? (
          <Spin />
        ) : record.isError ? (
          <Alert
            type="error"
            message="The recorded snapshot could not be loaded"
            action={
              <Button onClick={() => void record.refetch()}>Try again</Button>
            }
          />
        ) : record.data?.kind === "assessment" ? (
          <Space direction="vertical" style={{ width: "100%" }}>
            <AssessmentSummary
              assessment={record.data.assessment}
              onInspect={() => setCalculation(true)}
            />
            <Evidence
              data={record.data.assessment.inputs}
              caseId={record.data.assessment.caseId}
            />
          </Space>
        ) : (
          record.data?.kind === "investigation" && (
            <>
              <Alert
                type="info"
                message="Historical investigation snapshot"
                description="These are the agent statuses and findings recorded at this event, including evidence available then. Later retries do not replace this snapshot."
                style={{ marginBottom: 20 }}
              />
              <Row gutter={[20, 20]}>
                <Col xs={24} lg={12}>
                  <RepaymentFindings
                    historical
                    caseId={selected?.caseId}
                    data={record.data.run.inputs}
                    attempt={record.data.run.agents.repayment}
                  />
                </Col>
                <Col xs={24} lg={12}>
                  <CashFlowFindings
                    historical
                    caseId={selected?.caseId}
                    data={record.data.run.inputs}
                    attempt={record.data.run.agents.cash_flow}
                  />
                </Col>
              </Row>
            </>
          )
        )}
      </Drawer>
      <CalculationDrawer
        assessment={
          record.data?.kind === "assessment"
            ? record.data.assessment
            : undefined
        }
        open={calculation}
        onClose={() => setCalculation(false)}
        onEvidence={setRecordId}
      />
      <Drawer
        title="Original assessment record"
        open={Boolean(recordId)}
        width={900}
        onClose={() => setRecordId(null)}
      >
        {recordId && record.data?.kind === "assessment" && (
          <Evidence
            key={recordId}
            caseId={record.data.assessment.caseId}
            data={record.data.assessment.inputs}
            initialRecordId={recordId}
          />
        )}
      </Drawer>
    </Card>
  );
};
