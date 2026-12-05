import { useRef, useState } from "react";
import { Alert, Button, Col, Row, Skeleton, Space, Typography } from "antd";

import type { BorrowerWorkspace } from "@src/models/borrower.model";
import type { AgentName } from "@src/models/investigation.model";
import {
  investigationIsRunning,
  useInvestigation,
  useInvestigationCapabilities,
  useLatestInvestigation,
  useRetryInvestigation,
  useStartInvestigation,
} from "@src/services/investigation.service";
import { formatDateTime } from "@src/shared/utils/format";
import { CashFlowFindings } from "./CashFlowFindings";
import { RepaymentFindings } from "./RepaymentFindings";

export const InvestigationPanel = ({ data }: { data: BorrowerWorkspace }) => {
  const caseId = data.reviewCase.id;
  const capabilities = useInvestigationCapabilities();
  const latest = useLatestInvestigation(
    caseId,
    Boolean(capabilities.data?.enabled),
  );
  const [selectedId, setSelectedId] = useState<string>();
  const runId = selectedId ?? latest.data?.id ?? "";
  const status = useInvestigation(caseId, runId);
  const start = useStartInvestigation();
  const retry = useRetryInvestigation();
  const startKey = useRef<string | null>(null);
  const retryKeys = useRef<Record<string, string>>({});
  const run =
    status.data ??
    (latest.data?.id === runId ? latest.data : undefined) ??
    (start.data?.id === runId ? start.data : undefined);
  const busy =
    start.isPending ||
    retry.isPending ||
    Boolean(run && investigationIsRunning(run));
  const ready =
    capabilities.data?.enabled &&
    capabilities.data.configured &&
    !capabilities.isError &&
    !latest.isPending &&
    !latest.isError;

  const execute = () => {
    startKey.current ??= crypto.randomUUID();
    start.mutate(
      { caseId, requestKey: startKey.current },
      {
        onSuccess: (saved) => {
          startKey.current = null;
          setSelectedId(saved.id);
        },
      },
    );
  };

  const retryAgent = (agent: AgentName) => {
    if (!run) return;
    const failedAttemptId = run.agents[agent].id;
    retryKeys.current[failedAttemptId] ??= crypto.randomUUID();
    retry.mutate(
      {
        caseId,
        runId: run.id,
        agent,
        failedAttemptId,
        requestKey: retryKeys.current[failedAttemptId],
      },
      {
        onSuccess: () => {
          delete retryKeys.current[failedAttemptId];
        },
      },
    );
  };

  if (
    capabilities.isPending ||
    (capabilities.data?.enabled && latest.isPending)
  )
    return <Skeleton active />;
  const snapshot = run?.inputs ?? data;

  return (
    <Space direction="vertical" size="large" style={{ width: "100%" }}>
      <Space wrap>
        <Button
          type="primary"
          size="large"
          loading={start.isPending}
          disabled={!ready || busy}
          onClick={execute}
        >
          {run ? "Run new investigation" : "Run investigation"}
        </Button>
        {run && (
          <Typography.Text type="secondary">
            Saved run {run.id.slice(0, 8)} · {formatDateTime(run.createdAt)}
          </Typography.Text>
        )}
      </Space>
      {(!capabilities.data?.enabled ||
        !capabilities.data.configured ||
        capabilities.isError) && (
        <Alert
          type="info"
          showIcon
          message="Investigation access is unavailable"
          description="Model access and the synthetic demo must be enabled before running agents. Saved policy assessments remain available."
          action={
            capabilities.isError ? (
              <Button onClick={() => void capabilities.refetch()}>
                Try again
              </Button>
            ) : undefined
          }
        />
      )}
      {latest.isError && (
        <Alert
          type="error"
          message="Unable to load the latest investigation"
          action={
            <Button onClick={() => void latest.refetch()}>Try again</Button>
          }
        />
      )}
      {status.isError && (
        <Alert
          type="warning"
          message="Investigation refresh failed"
          description="Showing the last loaded findings. Refresh to confirm current progress."
          action={
            <Button onClick={() => void status.refetch()}>
              Refresh progress
            </Button>
          }
        />
      )}
      {start.isError && (
        <Alert
          type="error"
          message="Unable to confirm the investigation request"
          description="Try again to confirm the same request. Previously loaded findings remain visible."
        />
      )}
      {retry.isError && (
        <Alert
          type="error"
          message="Unable to confirm the agent retry"
          description="Existing findings remain visible. Retry the same failed agent to confirm the request."
        />
      )}
      {run?.followUp && (
        <Alert
          type="info"
          message={`Follow-up: ${run.followUp.from === "repayment" ? "Repayment" : "Cash-flow"} → ${run.followUp.to === "repayment" ? "Repayment" : "Cash-flow"}`}
          description={run.followUp.question}
        />
      )}
      <Row gutter={[20, 20]} style={{ width: "100%" }}>
        <Col xs={24} md={12}>
          <RepaymentFindings
            caseId={caseId}
            data={snapshot}
            attempt={run?.agents.repayment}
            onRetry={ready ? () => retryAgent("repayment") : undefined}
            retrying={retry.isPending && retry.variables?.agent === "repayment"}
          />
        </Col>
        <Col xs={24} md={12}>
          <CashFlowFindings
            caseId={caseId}
            data={snapshot}
            attempt={run?.agents.cash_flow}
            onRetry={ready ? () => retryAgent("cash_flow") : undefined}
            retrying={retry.isPending && retry.variables?.agent === "cash_flow"}
          />
        </Col>
      </Row>
    </Space>
  );
};
