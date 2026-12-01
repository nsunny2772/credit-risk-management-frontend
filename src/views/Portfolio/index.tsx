import { Button, Card, Empty, Table, Tag, Typography } from "antd";
import { Link } from "react-router-dom";

import { useBorrowers } from "@src/services/borrower.service";
import { formatDate } from "@src/shared/utils/format";

export const Portfolio = () => {
  const query = useBorrowers();

  return (
    <section>
      <Typography.Text type="secondary">PORTFOLIO</Typography.Text>
      <Typography.Title level={1}>Borrowers</Typography.Title>
      <Typography.Paragraph type="secondary">
        Review existing small-business loans and the evidence behind each case.
      </Typography.Paragraph>
      <Card>
        {query.isError ? (
          <Empty description="Borrower records are unavailable">
            <Button onClick={() => void query.refetch()}>Try again</Button>
          </Empty>
        ) : (
          <Table
            rowKey="id"
            loading={query.isPending}
            dataSource={query.data ?? []}
            pagination={false}
            scroll={{ x: 550 }}
            columns={[
              {
                title: "Borrower",
                dataIndex: "name",
                render: (name: string, row) => (
                  <Link to={`/borrowers/${row.id}`}>{name}</Link>
                ),
              },
              { title: "Reference", dataIndex: "id" },
              {
                title: "As of",
                dataIndex: "assessmentDate",
                render: formatDate,
              },
              { title: "Data", render: () => <Tag>Synthetic</Tag> },
              {
                title: "",
                render: (_, row) => (
                  <Link to={`/borrowers/${row.id}`}>Open workspace →</Link>
                ),
              },
            ]}
          />
        )}
      </Card>
    </section>
  );
};
