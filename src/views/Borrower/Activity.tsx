import { Card, Empty, Timeline, Typography } from "antd";

import type { BorrowerWorkspace } from "@src/models/borrower.model";
import { formatDate } from "@src/shared/utils/format";

export const Activity = ({ data }: { data: BorrowerWorkspace }) => (
  <Card title="Case activity">
    <Timeline
      items={[
        {
          children: (
            <>
              <Typography.Text strong>Review case opened</Typography.Text>
              <Typography.Paragraph type="secondary">
                {formatDate(data.reviewCase.createdAt)} · {data.reviewCase.id} ·
                Synthetic seed record
              </Typography.Paragraph>
            </>
          ),
        },
        ...data.assessments.map((run) => ({
          children: (
            <>
              <Typography.Text strong>Assessment recorded</Typography.Text>
              <Typography.Paragraph>
                {run.id} · {formatDate(run.assessedAt)} · {run.policyVersionId}
              </Typography.Paragraph>
            </>
          ),
        })),
        ...data.investigations.map((run) => ({
          children: (
            <>
              <Typography.Text strong>
                {run.agent === "repayment" ? "Repayment" : "Cash-flow"}{" "}
                investigation · {run.status}
              </Typography.Text>
              <Typography.Paragraph>
                {run.id} · {formatDate(run.startedAt)}
              </Typography.Paragraph>
            </>
          ),
        })),
      ]}
    />
    {!data.assessments.length && !data.investigations.length && (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description="No assessment or investigation runs recorded"
      />
    )}
  </Card>
);
