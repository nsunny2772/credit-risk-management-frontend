import { Alert, Button, Card, Table, Tag, Typography } from "antd";
import { Link } from "react-router-dom";

import { usePortfolio } from "@src/services/workbench.service";
import { checkLabels } from "@src/shared/utils/assessment";
import { formatDate, formatMoney } from "@src/shared/utils/format";

export const Portfolio = () => {
  const query = usePortfolio();
  return (
    <section>
      <Typography.Text type="secondary">PORTFOLIO</Typography.Text>
      <Typography.Title level={1}>Borrowers</Typography.Title>
      <Typography.Paragraph type="secondary">
        Review existing loans, verified-ledger overdue balances and current
        evidence gaps.
      </Typography.Paragraph>
      <Card>
        {query.isError ? (
          <Alert
            type="error"
            message="Borrower records are unavailable"
            action={
              <Button onClick={() => void query.refetch()}>Try again</Button>
            }
          />
        ) : (
          <Table
            rowKey="id"
            loading={query.isPending}
            dataSource={query.data ?? []}
            pagination={false}
            scroll={{ x: 1150 }}
            columns={[
              {
                title: "Borrower",
                render: (_, row) => (
                  <Link to={`/borrowers/${encodeURIComponent(row.id)}`}>
                    {row.name}
                    <br />
                    <Typography.Text type="secondary">{row.id}</Typography.Text>
                  </Link>
                ),
              },
              {
                title: "Financial date",
                dataIndex: "assessmentDate",
                render: formatDate,
              },
              {
                title: "Overdue balance",
                dataIndex: "overduePaise",
                render: formatMoney,
              },
              { title: "Days overdue", dataIndex: "daysOverdue" },
              {
                title: "Statement gaps",
                dataIndex: "missingStatementMonths",
                render: (count: number) => (
                  <Tag color={count ? "orange" : "green"}>
                    {count
                      ? `${count} month awaiting evidence`
                      : "Coverage verified"}
                  </Tag>
                ),
              },
              {
                title: "Last policy result",
                dataIndex: "lastAssessmentStatus",
                render: (_, row) =>
                  row.lastAssessmentStatus
                    ? checkLabels[row.lastAssessmentStatus]
                    : "Not run",
              },
              { title: "Open cases", dataIndex: "openCaseCount" },
              { title: "Open requests", dataIndex: "openRequestCount" },
              {
                title: "",
                render: (_, row) => (
                  <Link to={`/borrowers/${encodeURIComponent(row.id)}`}>
                    Open workspace →
                  </Link>
                ),
              },
            ]}
          />
        )}
      </Card>
    </section>
  );
};
