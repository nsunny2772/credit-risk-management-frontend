import { useRef } from "react";
import { Alert, Button, Card, Space, Table, Tag, Typography } from "antd";

import type { BorrowerWorkspace } from "@src/models/borrower.model";
import {
  useEvidenceRequests,
  useRequestStatement,
} from "@src/services/evidence-request.service";
import { StatementUpload } from "./StatementUpload";
import { formatDateTime, formatMonth } from "@src/shared/utils/format";

export const StatementRequests = ({
  data,
}: {
  data: Pick<BorrowerWorkspace, "reviewCase" | "evidence">;
}) => {
  const caseId = data.reviewCase.id;
  const requests = useEvidenceRequests(caseId);
  const mutation = useRequestStatement();
  const keys = useRef(new Map<string, string>());
  const requestStatement = (statementId: string) => {
    const requestKey = keys.current.get(statementId) ?? crypto.randomUUID();
    keys.current.set(statementId, requestKey);
    mutation.mutate({ caseId, statementId, requestKey });
  };
  return (
    <Card title="Statement requests" extra={<Tag>{data.reviewCase.id}</Tag>}>
      <Space direction="vertical" style={{ width: "100%" }}>
        <Typography.Text type="secondary">
          Request evidence for analyst review. A request does not verify a
          statement or change the overdue result.
        </Typography.Text>
        {requests.isError && (
          <Alert
            type="warning"
            showIcon
            message="Statement requests are unavailable"
            description="The synthetic evidence workflow may be disabled, or the service could not be reached."
            action={
              <Button onClick={() => void requests.refetch()}>Try again</Button>
            }
          />
        )}
        {mutation.isError && (
          <Alert
            type="error"
            showIcon
            message="Request could not be saved"
            description="Try the request again. Its reference is retained to prevent duplicates."
          />
        )}
        <Table
          pagination={false}
          loading={requests.isPending}
          rowKey="id"
          dataSource={data.evidence.statements}
          columns={[
            {
              title: "Account",
              dataIndex: "accountId",
              render: (id: string) => {
                const account = data.evidence.accounts.find(
                  (row) => row.id === id,
                );
                return account
                  ? `${account.label} ${account.maskedNumber}`
                  : id;
              },
            },
            { title: "Period", dataIndex: "period", render: formatMonth },
            {
              title: "Coverage",
              dataIndex: "status",
              render: (status: string) => (
                <Tag>{status.replaceAll("_", " ")}</Tag>
              ),
            },
            {
              title: "Review action",
              key: "action",
              render: (_, statement) => {
                const request = requests.data?.find(
                  (row) => row.statementId === statement.id,
                );
                if (request)
                  return (
                    <Space direction="vertical" size={0}>
                      <Tag
                        color={
                          request.status === "fulfilled" ? "green" : "blue"
                        }
                      >
                        {request.status === "fulfilled"
                          ? "Statement verified"
                          : "Statement requested"}
                      </Tag>
                      <Typography.Text type="secondary">
                        {formatDateTime(request.createdAt)}
                      </Typography.Text>
                      <StatementUpload
                        key={request.id}
                        caseId={caseId}
                        requestId={request.id}
                        readOnly={request.status === "fulfilled"}
                      />
                    </Space>
                  );
                if (statement.status !== "missing")
                  return (
                    <Typography.Text type="secondary">
                      No missing-evidence request needed
                    </Typography.Text>
                  );
                return (
                  <Button
                    disabled={
                      !requests.isSuccess ||
                      requests.isRefetchError ||
                      mutation.isPending ||
                      data.reviewCase.status !== "open"
                    }
                    loading={
                      mutation.isPending &&
                      mutation.variables?.statementId === statement.id
                    }
                    onClick={() => requestStatement(statement.id)}
                    aria-label={`Request ${formatMonth(statement.period)} statement`}
                  >
                    Request statement
                  </Button>
                );
              },
            },
          ]}
        />
      </Space>
    </Card>
  );
};
