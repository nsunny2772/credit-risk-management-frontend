import { useState } from "react";
import { Alert, Button, Card, Empty, Timeline, Typography } from "antd";

import type { SavedAssessment } from "@src/models/assessment.model";
import { useAssessments } from "@src/services/assessment.service";
import { CalculationDrawer } from "./CalculationDrawer";
import type { BorrowerWorkspace } from "@src/models/borrower.model";
import { formatDate } from "@src/shared/utils/format";

export const Activity = ({ data }: { data: BorrowerWorkspace }) => {
  const history = useAssessments(data.reviewCase.id);
  const [selected, setSelected] = useState<SavedAssessment>();
  return (
    <Card title="Case activity">
      <Timeline
        items={[
          {
            children: (
              <>
                <Typography.Text strong>Review case opened</Typography.Text>
                <Typography.Paragraph type="secondary">
                  {formatDate(data.reviewCase.createdAt)} · {data.reviewCase.id}{" "}
                  · Synthetic seed record
                </Typography.Paragraph>
              </>
            ),
          },
          ...(history.data ?? []).map((run) => ({
            children: (
              <>
                <Typography.Text strong>Assessment recorded</Typography.Text>
                <Typography.Paragraph>
                  {run.id} · {formatDate(run.assessedAt)} ·{" "}
                  {run.policyVersionId}
                </Typography.Paragraph>
                <Button type="link" onClick={() => setSelected(run)}>
                  Open saved assessment
                </Button>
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
      {history.isError && (
        <Alert
          type="error"
          message="Assessment history could not be refreshed"
        />
      )}
      <CalculationDrawer
        assessment={selected}
        open={Boolean(selected)}
        onClose={() => setSelected(undefined)}
      />
      {!history.data?.length && !data.investigations.length && (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="No assessment or investigation runs recorded"
        />
      )}
    </Card>
  );
};
