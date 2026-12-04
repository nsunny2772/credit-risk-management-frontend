import { useState } from "react";
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Drawer,
  Empty,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from "antd";

import type { SavedAssessment } from "@src/models/assessment.model";
import { formatMoney, formatMonth } from "@src/shared/utils/format";
import { Evidence } from "./Evidence";

const runLabel = (run: SavedAssessment) =>
  `${new Date(run.assessedAt).toLocaleString()} · ${run.id.slice(0, 8)}`;
const applicable = (run: SavedAssessment) =>
  run.results.status === "criterion_met" ||
  run.results.status === "criterion_not_met";
const optionalMoney = (value: string | null | undefined) =>
  value === null || value === undefined ? "Unknown" : formatMoney(value);

export const AssessmentComparison = ({
  assessments,
}: {
  assessments: SavedAssessment[];
}) => {
  const [previousId, setPreviousId] = useState<string>();
  const [evidence, setEvidence] = useState<SavedAssessment>();
  const current = assessments[0];
  const previous =
    assessments.slice(1).find((run) => run.id === previousId) ?? assessments[1];
  if (!current || !previous)
    return (
      <Card title="Compare assessments">
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Run an assessment before verification, then rerun after verification to compare saved results."
        />
      </Card>
    );
  const keys = [
    ...new Set(
      [...previous.results.observations, ...current.results.observations].map(
        (row) => `${row.accountId}:${row.period}`,
      ),
    ),
  ];
  const rows = keys.map((key) => ({
    key,
    earlier: previous.results.observations.find(
      (row) => `${row.accountId}:${row.period}` === key,
    ),
    latest: current.results.observations.find(
      (row) => `${row.accountId}:${row.period}` === key,
    ),
  }));
  const unchanged =
    current.results.status === previous.results.status &&
    current.results.overduePaise === previous.results.overduePaise &&
    current.results.daysOverdue === previous.results.daysOverdue;
  return (
    <Card title="Compare assessments">
      <Space direction="vertical" size="middle" style={{ width: "100%" }}>
        <Typography.Text type="secondary">
          Latest assessment compared with an earlier saved run. Each source view
          uses the evidence preserved with that run.
        </Typography.Text>
        <Select
          aria-label="Earlier assessment for comparison"
          style={{ width: "100%" }}
          value={previous.id}
          onChange={setPreviousId}
          options={assessments
            .slice(1)
            .map((run) => ({ value: run.id, label: runLabel(run) }))}
        />
        <Descriptions
          column={1}
          items={[
            {
              key: "current",
              label: "Latest run",
              children: runLabel(current),
            },
            {
              key: "previous",
              label: "Earlier run",
              children: runLabel(previous),
            },
            {
              key: "date",
              label: "Financial assessment date",
              children: current.inputs.assessmentDate,
            },
            {
              key: "known",
              label: "Latest statement evidence recorded at",
              children: current.inputs.evidenceRecordedAt
                ? new Date(current.inputs.evidenceRecordedAt).toLocaleString()
                : "Preserved historical snapshot",
            },
            {
              key: "overdue",
              label: "Overdue balance (earlier → latest)",
              children: `${applicable(previous) ? formatMoney(previous.results.overduePaise) : "Not assessed"} → ${applicable(current) ? formatMoney(current.results.overduePaise) : "Not assessed"}`,
            },
            {
              key: "days",
              label: "Days overdue (earlier → latest)",
              children: `${applicable(previous) ? previous.results.daysOverdue : "Not assessed"} → ${applicable(current) ? current.results.daysOverdue : "Not assessed"}`,
            },
            {
              key: "axis",
              label: "Axis-specific checks",
              children: <Tag>Not configured</Tag>,
            },
          ]}
        />
        <Alert
          type="info"
          message={
            unchanged
              ? "Overdue result unchanged"
              : "Overdue result differs between saved runs"
          }
          description="Statement verification updates coverage and cash-flow observations. A transfer remains separate from posted repayments; only verified repayment evidence and a fresh policy-engine run can change the overdue result."
        />
        <Table
          rowKey="key"
          pagination={false}
          scroll={{ x: 900 }}
          dataSource={rows}
          columns={[
            {
              title: "Account / period",
              render: (_, row) => {
                const item = row.latest ?? row.earlier;
                return item
                  ? `${item.accountId} · ${formatMonth(item.period)}`
                  : row.key;
              },
            },
            {
              title: "Earlier coverage",
              render: (_, row) => (
                <Tag>
                  {row.earlier?.status.replaceAll("_", " ") ?? "Not assessed"}
                </Tag>
              ),
            },
            {
              title: "Latest coverage",
              render: (_, row) => (
                <Tag
                  color={row.latest?.status === "verified" ? "green" : "orange"}
                >
                  {row.latest?.status.replaceAll("_", " ") ?? "Not assessed"}
                </Tag>
              ),
            },
            {
              title: "Earlier inflow",
              render: (_, row) => optionalMoney(row.earlier?.inflowPaise),
            },
            {
              title: "Latest inflow",
              render: (_, row) => optionalMoney(row.latest?.inflowPaise),
            },
            {
              title: "Earlier outflow",
              render: (_, row) => optionalMoney(row.earlier?.outflowPaise),
            },
            {
              title: "Latest outflow",
              render: (_, row) => optionalMoney(row.latest?.outflowPaise),
            },
            {
              title: "Latest inflow change",
              render: (_, row) =>
                row.latest?.inflowChangePercent === null ||
                row.latest?.inflowChangePercent === undefined
                  ? "Unknown"
                  : `${row.latest.inflowChangePercent}%`,
            },
          ]}
        />
        <Space wrap>
          <Button onClick={() => setEvidence(previous)}>
            View earlier evidence
          </Button>
          <Button onClick={() => setEvidence(current)}>
            View latest evidence
          </Button>
        </Space>
        <Drawer
          title="Evidence preserved with the selected run"
          open={Boolean(evidence)}
          width={1100}
          onClose={() => setEvidence(undefined)}
        >
          {evidence && (
            <Evidence
              key={evidence.id}
              data={evidence.inputs}
              caseId={evidence.caseId}
            />
          )}
        </Drawer>
      </Space>
    </Card>
  );
};
