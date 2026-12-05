import {
  Alert,
  Button,
  Descriptions,
  Drawer,
  Space,
  Table,
  Tag,
  Typography,
} from "antd";

import type { SavedAssessment } from "@src/models/assessment.model";
import { checkColor, checkLabels } from "@src/shared/utils/assessment";
import { formatDate, formatMoney, formatMonth } from "@src/shared/utils/format";

interface Props {
  assessment?: SavedAssessment;
  open: boolean;
  onClose: () => void;
  onEvidence?: (id: string) => void;
}

export const CalculationDrawer = ({
  assessment,
  open,
  onClose,
  onEvidence,
}: Props) => (
  <Drawer
    title="Assessment calculation and source"
    open={open}
    onClose={onClose}
    width={850}
  >
    {assessment && (
      <>
        <Space wrap>
          <Tag color={checkColor(assessment.results.status)}>
            {checkLabels[assessment.results.status]}
          </Tag>
          <Typography.Text>
            Evidence as of {formatDate(assessment.inputs.assessmentDate)}
          </Typography.Text>
        </Space>
        <Typography.Title level={4}>
          {["criterion_met", "criterion_not_met"].includes(
            assessment.results.status,
          )
            ? `${assessment.results.daysOverdue} days compared with > 90 days`
            : "Check loan scope and policy configuration"}
        </Typography.Title>
        <Typography.Paragraph>
          Unpaid amount = scheduled principal + interest − verified posted
          repayments. Elapsed days = assessment date − contractual due date, in
          UTC calendar days. Exactly 90 days does not meet this criterion.
          Unallocated transfers are excluded.
        </Typography.Paragraph>
        <Alert
          type="info"
          message="Saved assessment evidence"
          description="This view uses the original inputs saved with this run. Later record changes do not rewrite it."
          style={{ marginBottom: 20 }}
        />
        {assessment.results.loans.map((loan) => (
          <section key={loan.loanId} style={{ marginBottom: 24 }}>
            <Space wrap>
              <Typography.Title level={5}>{loan.loanId}</Typography.Title>
              <Tag color={checkColor(loan.status)}>
                {checkLabels[loan.status]}
              </Tag>
            </Space>
            <Typography.Paragraph>{loan.reason}</Typography.Paragraph>
            <Table
              size="small"
              rowKey="instalmentId"
              dataSource={loan.rows}
              pagination={false}
              scroll={{ x: 690 }}
              columns={[
                { title: "Due", dataIndex: "dueOn", render: formatDate },
                {
                  title: "Scheduled",
                  dataIndex: "scheduledPaise",
                  render: formatMoney,
                },
                {
                  title: "Verified paid",
                  dataIndex: "paidPaise",
                  render: formatMoney,
                },
                {
                  title: "Remaining",
                  dataIndex: "remainingPaise",
                  render: formatMoney,
                },
                { title: "Days", dataIndex: "daysOverdue" },
                {
                  title: "Evidence",
                  render: (_, row) =>
                    onEvidence ? (
                      <Space direction="vertical">
                        <Button
                          type="link"
                          onClick={() => onEvidence(row.instalmentId)}
                        >
                          Schedule
                        </Button>
                        {row.repaymentIds.map((id) => (
                          <Button
                            type="link"
                            key={id}
                            onClick={() => onEvidence(id)}
                          >
                            {id}
                          </Button>
                        ))}
                      </Space>
                    ) : (
                      row.instalmentId
                    ),
                },
              ]}
            />
          </section>
        ))}
        <Typography.Title level={4}>Cash-flow observations</Typography.Title>
        <Typography.Paragraph type="secondary">
          Verified statement activity only. Changes are observations, not bank
          risk thresholds. A missing month is unknown, not zero cash flow.
        </Typography.Paragraph>
        <Table
          size="small"
          rowKey="statementId"
          pagination={false}
          dataSource={assessment.results.observations}
          scroll={{ x: 650 }}
          columns={[
            { title: "Account", dataIndex: "accountId" },
            { title: "Period", dataIndex: "period", render: formatMonth },
            { title: "Coverage", dataIndex: "status" },
            {
              title: "Inflows",
              dataIndex: "inflowPaise",
              render: (value: string | null) =>
                value === null ? "Unknown" : formatMoney(value),
            },
            {
              title: "Change",
              dataIndex: "inflowChangePercent",
              render: (value: string | null) =>
                value === null ? "—" : `${value}%`,
            },
            {
              title: "Source",
              render: (_, row) => (
                <Button
                  type="link"
                  disabled={!onEvidence}
                  onClick={() => onEvidence?.(row.statementId)}
                >
                  Statement
                </Button>
              ),
            },
          ]}
        />
        <Typography.Title level={4}>Exact source clause</Typography.Title>
        <Typography.Paragraph strong>
          {assessment.inputs.policy.clauseRef}
        </Typography.Paragraph>
        <Typography.Paragraph>
          {assessment.inputs.policy.passage}
        </Typography.Paragraph>
        <Descriptions
          column={1}
          items={[
            {
              key: "version",
              label: "Policy version",
              children: assessment.inputs.policy.version,
            },
            {
              key: "id",
              label: "Version ID",
              children: assessment.policyVersionId,
            },
            {
              key: "date",
              label: "Version effective from",
              children: assessment.inputs.policy.effectiveFrom
                ? formatDate(assessment.inputs.policy.effectiveFrom)
                : "Not established",
            },
            {
              key: "scope",
              label: "Stored scope notes at ingestion",
              children: (
                <>
                  <Typography.Paragraph>
                    {assessment.inputs.policy.scope}
                  </Typography.Paragraph>
                  <Typography.Text type="secondary">
                    These notes are preserved from ingestion. The saved result
                    records the dated demo criterion; bank production approval
                    is separate.
                  </Typography.Text>
                </>
              ),
            },
            {
              key: "hash",
              label: "Passage SHA-256",
              children: (
                <Typography.Text style={{ overflowWrap: "anywhere" }}>
                  {assessment.inputs.policy.contentSha256}
                </Typography.Text>
              ),
            },
          ]}
        />
        <Typography.Link
          href={assessment.inputs.policy.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          Open authoritative source ↗
        </Typography.Link>
        <Typography.Paragraph type="secondary" style={{ marginTop: 20 }}>
          {assessment.results.limitation}
        </Typography.Paragraph>
      </>
    )}
  </Drawer>
);
