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
  InvestigationCitation,
} from "@src/models/investigation.model";
import { getPolicies } from "@src/services/borrower.service";
import { Evidence } from "./Evidence";

interface Props {
  data: Pick<BorrowerWorkspace, "borrower" | "evidence">;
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

export const RepaymentFindings = ({
  data,
  attempt,
  onRetry,
  retrying = false,
}: Props) => {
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
        title="Repayment agent"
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
            {attempt ? statusLabels[attempt.status] : "Not started"}
          </Tag>
        }
      >
        <Space direction="vertical" size="middle" style={{ width: "100%" }}>
          {(attempt?.status === "queued" || attempt?.status === "running") && (
            <Space>
              <Spin size="small" />
              <Typography.Text>Checking repayment evidence</Typography.Text>
            </Space>
          )}
          {attempt?.status === "failed" && (
            <Alert
              type="error"
              showIcon
              message="Repayment investigation failed"
              description={
                attempt.error?.message ?? "The investigation could not finish."
              }
              action={
                attempt.error?.retryable && onRetry ? (
                  <Button loading={retrying} onClick={onRetry}>
                    Retry repayment agent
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
                description="No repayment findings yet"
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
              type="warning"
              showIcon
              message="Allocation needs verification"
              description="An unallocated transfer is not a posted repayment. Compare it with the verified ledger before requesting review. The policy engine owns the overdue result."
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
