import { useRef, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Drawer,
  Select,
  Skeleton,
  Space,
  Typography,
} from "antd";

import type { SavedAssessment } from "@src/models/assessment.model";
import {
  useAssessments,
  useRunAssessment,
} from "@src/services/assessment.service";
import { formatDateTime } from "@src/shared/utils/format";
import { AssessmentComparison } from "./AssessmentComparison";
import { AssessmentSummary } from "./AssessmentSummary";
import { Evidence } from "./Evidence";
import { CalculationDrawer } from "./CalculationDrawer";

export const AssessmentPanel = ({ caseId }: { caseId: string }) => {
  const history = useAssessments(caseId);
  const run = useRunAssessment();
  const requestKey = useRef<string | null>(null);
  const [selectedId, setSelectedId] = useState<string>();
  const [inspecting, setInspecting] = useState(false);
  const [recordId, setRecordId] = useState<string | null>(null);
  const loaded: SavedAssessment[] = history.data ?? [];
  const saved =
    run.data && !loaded.some((item) => item.id === run.data.id)
      ? [run.data, ...loaded]
      : loaded;
  const selected = saved.find((item) => item.id === selectedId) ?? saved[0];

  const execute = () => {
    requestKey.current ??= crypto.randomUUID();
    run.mutate(
      { caseId, requestKey: requestKey.current },
      {
        onSuccess: (result) => {
          requestKey.current = null;
          setSelectedId(result.id);
        },
      },
    );
  };

  if (history.isPending)
    return (
      <Card>
        <Skeleton active />
      </Card>
    );

  return (
    <Space direction="vertical" size="middle" style={{ width: "100%" }}>
      {history.isError && (
        <Alert
          type="error"
          message="Unable to load assessment history"
          action={
            <Button onClick={() => void history.refetch()}>Try again</Button>
          }
        />
      )}
      {saved.length > 0 && (
        <div>
          <Typography.Text type="secondary">Saved assessment </Typography.Text>
          <Select
            aria-label="Saved assessment"
            value={selected?.id}
            onChange={(id) => {
              setSelectedId(id);
              setRecordId(null);
            }}
            style={{ width: "min(100%, 460px)" }}
            options={saved.map((item, index) => ({
              value: item.id,
              label: `${index === 0 ? "Latest" : "Earlier"} · ${formatDateTime(item.assessedAt)} · ${item.id.slice(0, 8)}`,
            }))}
          />
        </div>
      )}
      <AssessmentSummary
        assessment={selected}
        onRun={history.isError ? undefined : execute}
        onInspect={() => setInspecting(true)}
        pending={run.isPending}
        failed={run.isError}
      />
      <AssessmentComparison assessments={saved} />
      <CalculationDrawer
        onEvidence={setRecordId}
        assessment={selected}
        open={inspecting}
        onClose={() => setInspecting(false)}
      />
      <Drawer
        title="Original evidence saved with this assessment"
        width={1000}
        open={Boolean(recordId)}
        onClose={() => setRecordId(null)}
      >
        {selected && recordId && (
          <Evidence
            key={`${selected.id}:${recordId}`}
            caseId={selected.caseId}
            data={selected.inputs}
            initialRecordId={recordId}
          />
        )}
      </Drawer>
    </Space>
  );
};
