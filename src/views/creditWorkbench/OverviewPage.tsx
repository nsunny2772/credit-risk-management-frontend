import { useQuery } from "@tanstack/react-query";
import { Button, Card, Col, Row, Statistic, Table, Typography } from "antd";
import { Link } from "react-router-dom";

import api, { workbenchPreview } from "@src/services/credit-workbench.service";
import {
  PREVIEW_APPLICATIONS,
  PREVIEW_POLICIES,
} from "@src/constants/workbench.constants";
import {
  PageHeading,
  RequestState,
  Status,
} from "@src/shared/components/workbenchUi";
import { formatMoney } from "@src/shared/utils/format";

const OverviewPage = () => {
  const applications = useQuery({
    queryKey: ["cw", "applications"],
    queryFn: () => api.applications(),
    enabled: !workbenchPreview,
  });
  const policies = useQuery({
    queryKey: ["cw", "policies"],
    queryFn: () => api.documents({ type: "policy" }),
    enabled: !workbenchPreview,
  });
  const rows = workbenchPreview
    ? PREVIEW_APPLICATIONS
    : (applications.data?.applications ?? []);
  const docs = workbenchPreview
    ? PREVIEW_POLICIES
    : (policies.data?.attachments ?? []);
  return (
    <>
      <PageHeading
        eyebrow="PORTFOLIO AT A GLANCE"
        title="A clearer view of every application"
        description="Bring policy evidence, financial observations and human judgement into one workspace."
        action={
          <Link to="/applications">
            <Button type="primary">View applications</Button>
          </Link>
        }
      />
      <RequestState
        loading={applications.isFetching}
        error={applications.error ?? policies.error}
        retry={() => {
          void applications.refetch();
          void policies.refetch();
        }}
      />
      <Row gutter={[16, 16]} className="cw-stat-row">
        {[
          { title: "Applications in view", value: rows.length },
          {
            title: "Awaiting evidence",
            value: rows.filter((row) => row.status === "awaiting_evidence")
              .length,
          },
          { title: "Policy documents in view", value: docs.length },
        ].map((stat) => (
          <Col xs={24} md={8} key={stat.title}>
            <Card>
              <Statistic title={stat.title} value={stat.value} />
              <span className="cw-muted">
                Current page{workbenchPreview ? " · preview" : ""}
              </span>
            </Card>
          </Col>
        ))}
      </Row>
      <Card
        title="Recent applications"
        extra={<Link to="/applications">View all →</Link>}
      >
        <Table
          rowKey="id"
          dataSource={rows.slice(0, 5)}
          pagination={false}
          columns={[
            {
              title: "Borrower",
              render: (_, row) => (
                <Link to={`/applications/${row.id}`}>
                  <strong>{row.borrowerName}</strong>
                </Link>
              ),
            },
            {
              title: "Requested amount",
              render: (_, row) => formatMoney(row.requestedAmountPaise),
            },
            { title: "Product", dataIndex: "productCode" },
            {
              title: "Status",
              render: (_, row) => <Status value={row.status} />,
            },
          ]}
          scroll={{ x: 600 }}
        />
      </Card>
      <Row gutter={[16, 16]} className="cw-section">
        <Col xs={24} md={14}>
          <Card className="cw-guide-card">
            <span className="cw-eyebrow">YOUR WORKFLOW</span>
            <Typography.Title level={3}>
              From evidence to a considered decision
            </Typography.Title>
            <p>
              Upload policy documents, prepare borrower evidence, investigate
              findings and record the analyst’s review.
            </p>
            <Link to="/policies">
              <Button>Manage policies →</Button>
            </Link>
          </Card>
        </Col>
        <Col xs={24} md={10}>
          <Card title="Policy-led, human-reviewed">
            <p>
              Financial calculations stay separate from AI findings. Scores
              remain unconfigured until approved rules exist.
            </p>
            <p className="cw-muted">
              A document or transfer alone is never proof of eligibility.
            </p>
          </Card>
        </Col>
      </Row>
    </>
  );
};
export default OverviewPage;
