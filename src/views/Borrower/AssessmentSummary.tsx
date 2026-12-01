import { Alert, Button, Card, Space, Tag, Typography } from "antd";

import type { SavedAssessment } from "@src/models/assessment.model";
import { checkColor, checkLabels } from "@src/shared/utils/assessment";
import { formatDate, formatMoney } from "@src/shared/utils/format";

interface Props {
  assessment?: SavedAssessment;
  onRun?: () => void;
  onInspect?: () => void;
  pending?: boolean;
  failed?: boolean;
}

export const AssessmentSummary = ({
  assessment,
  onRun,
  onInspect,
  pending,
  failed,
}: Props) => (
  <Card
    title="Policy result"
    extra={
      <Space wrap>
        {assessment && (
          <Tag color={checkColor(assessment.results.status)}>
            {checkLabels[assessment.results.status]}
          </Tag>
        )}
        {onRun && (
          <Button type="primary" loading={pending} onClick={onRun}>
            {assessment ? "Rerun assessment" : "Run assessment"}
          </Button>
        )}
      </Space>
    }
  >
    {failed && (
      <Alert
        type="error"
        showIcon
        message="Unable to confirm the assessment"
        description="Retry to recover the same request. Earlier saved results remain available."
        style={{ marginBottom: 16 }}
      />
    )}
    <Typography.Title level={5}>
      RBI term-loan overdue criterion
    </Typography.Title>
    {assessment ? (
      <>
        <Typography.Paragraph>
          Evidence as of {formatDate(assessment.results.assessmentDate)}
          {["criterion_met", "criterion_not_met"].includes(
            assessment.results.status,
          )
            ? ` · ${formatMoney(assessment.results.overduePaise)} unpaid · ${assessment.results.daysOverdue} days`
            : " · Review policy configuration and loan scope before interpreting amounts."}
        </Typography.Paragraph>
        <Typography.Paragraph type="secondary">
          {assessment.results.limitation}
        </Typography.Paragraph>
        {onInspect && (
          <Button onClick={onInspect}>
            View calculation and source clause
          </Button>
        )}
      </>
    ) : (
      <Typography.Paragraph type="secondary">
        No saved policy assessment yet. Run the check against verified repayment
        evidence.
      </Typography.Paragraph>
    )}
    <div style={{ marginTop: 16 }}>
      <Tag>Axis-specific checks: Not configured</Tag>
    </div>
  </Card>
);
