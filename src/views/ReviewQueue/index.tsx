import { useState } from "react";
import {
  Alert,
  Button,
  Card,
  Empty,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from "antd";
import { Link } from "react-router-dom";

import { useReviewQueue } from "@src/services/workbench.service";
import { formatDateTime, formatMonth } from "@src/shared/utils/format";

export const ReviewQueue = () => {
  const query = useReviewQueue();
  const [all, setAll] = useState(false);
  return (
    <section>
      <Typography.Text type="secondary">ANALYST REVIEW</Typography.Text>
      <Typography.Title level={1}>Review queue</Typography.Title>
      <Typography.Paragraph type="secondary">
        Track open cases, missing evidence and records awaiting review.
      </Typography.Paragraph>
      {query.isError ? (
        <Alert
          type="error"
          message="Review records are unavailable"
          action={
            <Button onClick={() => void query.refetch()}>Try again</Button>
          }
        />
      ) : (
        <Space direction="vertical" size="large" style={{ width: "100%" }}>
          <Card title="Review cases">
            <Table
              rowKey="id"
              loading={query.isPending}
              dataSource={query.data?.cases ?? []}
              pagination={false}
              scroll={{ x: 700 }}
              columns={[
                {
                  title: "Borrower / case",
                  render: (_, row) => (
                    <Link
                      to={`/borrowers/${encodeURIComponent(row.borrowerId)}?tab=overview`}
                    >
                      {row.borrowerName} · {row.id}
                    </Link>
                  ),
                },
                { title: "Review", dataIndex: "title" },
                {
                  title: "Status",
                  dataIndex: "status",
                  render: (status: string) => <Tag color="blue">{status}</Tag>,
                },
                {
                  title: "Open evidence requests",
                  dataIndex: "openRequestCount",
                },
                {
                  title: "Unallocated transfers",
                  dataIndex: "unallocatedTransferCount",
                  render: (count: number) =>
                    count ? (
                      <Tag color="orange">{count} needs allocation review</Tag>
                    ) : (
                      "None"
                    ),
                },
              ]}
            />
          </Card>
          <Card
            title="Statement requests"
            extra={
              <Select
                aria-label="Request status filter"
                value={all ? "all" : "open"}
                onChange={(value) => setAll(value === "all")}
                options={[
                  { value: "open", label: "Open requests" },
                  { value: "all", label: "All requests" },
                ]}
              />
            }
          >
            <Table
              rowKey="id"
              loading={query.isPending}
              dataSource={(query.data?.requests ?? []).filter(
                (row) => all || row.status === "open",
              )}
              pagination={false}
              locale={{
                emptyText: (
                  <Empty
                    description={
                      all
                        ? "No statement requests recorded"
                        : "No open statement requests"
                    }
                  />
                ),
              }}
              scroll={{ x: 700 }}
              columns={[
                {
                  title: "Account / period",
                  render: (_, row) =>
                    `${row.accountId} · ${formatMonth(row.period)}`,
                },
                {
                  title: "Requested",
                  dataIndex: "createdAt",
                  render: formatDateTime,
                },
                {
                  title: "Status",
                  dataIndex: "status",
                  render: (status: string) => (
                    <Tag color={status === "fulfilled" ? "green" : "orange"}>
                      {status === "fulfilled"
                        ? "Verified / fulfilled"
                        : "Awaiting evidence verification"}
                    </Tag>
                  ),
                },
                { title: "Saved documents", dataIndex: "documentCount" },
                {
                  title: "",
                  render: (_, row) => (
                    <Link
                      to={`/borrowers/${encodeURIComponent(row.borrowerId)}?tab=evidence`}
                    >
                      Open evidence review
                    </Link>
                  ),
                },
              ]}
            />
          </Card>
          <Alert
            type="info"
            message="Transfer allocation is a separate review"
            description="A verified account statement updates coverage and cash-flow observations. It does not approve a transfer as a posted loan repayment."
          />
        </Space>
      )}
    </section>
  );
};
