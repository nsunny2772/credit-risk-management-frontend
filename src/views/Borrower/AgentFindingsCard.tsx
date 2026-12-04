import { useState } from "react";
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Drawer,
  Empty,
  Space,
  Spin,
  Tag,
  Typography,
} from "antd";
import { useQuery } from "@tanstack/react-query";

import type { BorrowerWorkspace } from "@src/models/borrower.model";
import type {
  AgentAttempt,
  AgentName,
  InvestigationCitation,
} from "@src/models/investigation.model";
import { getPolicies } from "@src/services/borrower.service";
import { formatMonth } from "@src/shared/utils/format";
import { Evidence } from "./Evidence";

export interface AgentFindingsProps {
  data: Pick<BorrowerWorkspace, "borrower" | "evidence">;
  caseId?: string;
  historical?: boolean;
  attempt?: AgentAttempt;
  onRetry?: () => void;
  retrying?: boolean;
}

const statusLabels = {
  queued: "Queued",
  running: "Investigating",
  completed: "Completed",
  failed: "Failed",
};
const findingLabels = {
  observation: "Observation",
  needs_verification: "Needs verification",
  inconclusive: "Inconclusive",
};

export const AgentFindingsCard = ({
  agent,
  data,
  attempt,
  caseId,
  onRetry,
  retrying = false,
  historical = false,
}: AgentFindingsProps & { agent: AgentName }) => {
  const title = agent === "repayment" ? "Repayment agent" : "Cash-flow agent";
  const label = agent === "repayment" ? "repayment" : "cash-flow";
  const [selected, setSelected] = useState<InvestigationCitation | null>(null);
  const policyQuery = useQuery({
    queryKey: ["policies"],
    queryFn: getPolicies,
    enabled: selected?.kind === "policy",
    retry: false,
  });
  const policy =
    selected?.kind === "policy"
      ? policyQuery.data?.find(
          (row) =>
            row.id === selected.policyVersionId &&
            row.version === selected.version &&
            row.clauseRef === selected.clauseRef &&
            row.contentSha256 === selected.contentSha256,
        )
      : undefined;
  const recordAvailable = (citation: InvestigationCitation) => {
    if (citation.kind === "policy") return true;
    const record = data.evidence[citation.collection].find(
      (row) => row.id === citation.recordId,
    );
    return Boolean(
      record &&
      ("sourceRef" in record ? record.sourceRef : null) ===
        citation.sourceRef &&
      Object.values(data.evidence)
        .flat()
        .filter((row) => row.id === citation.recordId).length === 1,
    );
  };

  return (
    <>
      <Card
        title={title}
        extra={
          <Tag
            color={
              attempt?.status === "failed"
                ? "red"
                : attempt?.status === "completed"
                  ? "green"
                  : "blue"
            }
          >
            {attempt
              ? `${historical ? "Recorded: " : ""}${statusLabels[attempt.status]}`
              : "Not started"}
          </Tag>
        }
      >
        <Space direction="vertical" size="middle" style={{ width: "100%" }}>
          {!historical &&
            (attempt?.status === "queued" || attempt?.status === "running") && (
              <Space>
                <Spin size="small" />
                <Typography.Text>Checking {label} evidence</Typography.Text>
              </Space>
            )}
          {attempt?.status === "failed" && (
            <Alert
              type="error"
              showIcon
              message={`${agent === "repayment" ? "Repayment" : "Cash-flow"} investigation failed`}
              description={
                attempt.error?.message ?? "The investigation could not finish."
              }
              action={
                attempt.error?.retryable && onRetry ? (
                  <Button loading={retrying} onClick={onRetry}>
                    Retry {label} agent
                  </Button>
                ) : undefined
              }
            />
          )}
          {!attempt?.findings.length &&
            attempt?.status !== "running" &&
            attempt?.status !== "queued" && (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={`No ${label} findings yet`}
              />
            )}
          {attempt?.findings.map((finding) => (
            <section key={finding.id}>
              <Tag
                color={finding.conclusion === "observation" ? "blue" : "gold"}
              >
                {findingLabels[finding.conclusion]}
              </Tag>
              <Typography.Paragraph strong>
                {finding.summary}
              </Typography.Paragraph>
              {agent === "cash_flow" &&
                finding.citations.map((citation, index) => {
                  if (
                    citation.kind !== "record" ||
                    citation.collection !== "statements" ||
                    !recordAvailable(citation)
                  )
                    return null;
                  const statement = data.evidence.statements.find(
                    (row) => row.id === citation.recordId,
                  )!;
                  const account = data.evidence.accounts.find(
                    (row) => row.id === statement.accountId,
                  );
                  return (
                    <Descriptions
                      key={index}
                      size="small"
                      column={1}
                      items={[
                        {
                          key: "account",
                          label: "Account",
                          children: account
                            ? `${account.label} · ${account.maskedNumber}`
                            : statement.accountId,
                        },
                        {
                          key: "period",
                          label: "Statement period",
                          children: formatMonth(statement.period),
                        },
                        {
                          key: "status",
                          label: "Coverage",
                          children:
                            statement.status === "missing"
                              ? "Missing"
                              : statement.status === "verified"
                                ? "Verified"
                                : "Needs verification",
                        },
                      ]}
                    />
                  );
                })}
              <Space direction="vertical">
                {finding.citations.map((citation, index) => (
                  <Button
                    key={index}
                    type="link"
                    disabled={!recordAvailable(citation)}
                    onClick={() => setSelected(citation)}
                  >
                    {citation.kind === "record"
                      ? `View ${citation.recordId}${recordAvailable(citation) ? "" : " — evidence unavailable"}`
                      : `View source clause ${citation.clauseRef}`}
                  </Button>
                ))}
              </Space>
              {finding.openQuestions.length > 0 && (
                <>
                  <Typography.Text strong>Open questions</Typography.Text>
                  <ul>
                    {finding.openQuestions.map((question, index) => (
                      <li key={index}>{question}</li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          ))}
          {Boolean(attempt?.findings.length) && (
            <Alert
              type={agent === "repayment" ? "warning" : "info"}
              showIcon
              message={
                agent === "repayment"
                  ? "Allocation needs verification"
                  : "Cash-flow observations"
              }
              description={
                agent === "repayment"
                  ? "An unallocated transfer is not a posted repayment. Compare it with the verified ledger before requesting review. The policy engine owns the overdue result."
                  : "Missing activity is unknown, not zero. Cash-flow changes are observations; Axis-specific checks remain Not configured. Statement verification does not change the overdue result."
              }
            />
          )}
        </Space>
      </Card>
      <Drawer
        title="Investigation evidence"
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        width={850}
      >
        {selected?.kind === "record" && recordAvailable(selected) && (
          <Evidence
            key={`${selected.collection}:${selected.recordId}`}
            data={data}
            caseId={caseId}
            initialRecordId={selected.recordId}
          />
        )}
        {selected?.kind === "record" && !recordAvailable(selected) && (
          <Alert
            type="warning"
            message="The cited evidence is unavailable in this investigation snapshot"
          />
        )}
        {selected?.kind === "policy" && policyQuery.isPending && <Spin />}
        {selected?.kind === "policy" && !policyQuery.isPending && !policy && (
          <Alert
            type="error"
            message="Unable to load the exact cited policy version"
            action={
              <Button onClick={() => void policyQuery.refetch()}>
                Try again
              </Button>
            }
          />
        )}
        {selected?.kind === "policy" && policy && (
          <>
            <Typography.Title level={4}>{policy.clauseRef}</Typography.Title>
            <Typography.Paragraph>{policy.passage}</Typography.Paragraph>
            <Descriptions
              column={1}
              items={[
                { key: "version", label: "Version", children: policy.version },
                { key: "scope", label: "Scope", children: policy.scope },
                {
                  key: "hash",
                  label: "Passage SHA-256",
                  children: (
                    <Typography.Text style={{ overflowWrap: "anywhere" }}>
                      {policy.contentSha256}
                    </Typography.Text>
                  ),
                },
              ]}
            />
          </>
        )}
      </Drawer>
    </>
  );
};
