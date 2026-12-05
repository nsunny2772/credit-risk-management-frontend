import {
  Alert,
  Button,
  Card,
  Col,
  Descriptions,
  Row,
  Skeleton,
  Space,
  Statistic,
  Tabs,
  Tag,
  Typography,
} from "antd";
import { Link, useParams, useSearchParams } from "react-router-dom";

import { useBorrower } from "@src/services/borrower.service";
import { formatDate, formatMoney } from "@src/shared/utils/format";
import { AssessmentPanel } from "./AssessmentPanel";
import { Activity } from "./Activity";
import { Evidence } from "./Evidence";
import { StatementRequests } from "./StatementRequests";
import { InvestigationPanel } from "./InvestigationPanel";
import styles from "./borrower.module.scss";

export const Borrower = () => {
  const { borrowerId = "" } = useParams();
  const query = useBorrower(borrowerId);
  const [search, setSearch] = useSearchParams();
  const requestedTab = search.get("tab") ?? "overview";
  const activeTab = [
    "overview",
    "investigations",
    "evidence",
    "activity",
  ].includes(requestedTab)
    ? requestedTab
    : "overview";

  if (query.isPending)
    return (
      <Card>
        <Skeleton active paragraph={{ rows: 8 }} />
      </Card>
    );
  if (query.isError && !query.data)
    return (
      <Alert
        type="error"
        showIcon
        message="Unable to load this borrower"
        description="Check that the borrower exists and the service is available."
        action={<Button onClick={() => void query.refetch()}>Try again</Button>}
      />
    );
  const data = query.data;

  const overview = (
    <Space direction="vertical" size="large" className={styles.fullWidth}>
      <AssessmentPanel key={data.reviewCase.id} caseId={data.reviewCase.id} />
      <Row gutter={[20, 20]}>
        <Col xs={24} xl={14}>
          <Card title="Borrower details">
            <Descriptions
              column={1}
              items={[
                {
                  key: "name",
                  label: "Business",
                  children: data.borrower.name,
                },
                {
                  key: "type",
                  label: "Loan type",
                  children: "Small-business term loans",
                },
                {
                  key: "loans",
                  label: "Linked loans",
                  children: data.evidence.loans.length,
                },
                {
                  key: "account",
                  label: "Linked account",
                  children: data.evidence.accounts
                    .map((a) => `${a.label} ${a.maskedNumber}`)
                    .join(", "),
                },
              ]}
            />
          </Card>
        </Col>
        <Col xs={24} xl={10}>
          <Card
            title="Review case"
            extra={<Tag color="blue">{data.reviewCase.status}</Tag>}
          >
            <Typography.Text type="secondary">
              {data.reviewCase.id}
            </Typography.Text>
            <Typography.Paragraph className={styles.caseTitle}>
              {data.reviewCase.title}
            </Typography.Paragraph>
            <Typography.Text type="secondary">
              Unallocated transfers require verification before they can be
              treated as repayments.
            </Typography.Text>
          </Card>
        </Col>
      </Row>
    </Space>
  );

  const investigations = (
    <InvestigationPanel key={data.reviewCase.id} data={data} />
  );

  return (
    <section>
      <Link to="/" className={styles.back}>
        ← Portfolio
      </Link>
      <div className={styles.heading}>
        <div>
          <Typography.Text type="secondary">BORROWER WORKSPACE</Typography.Text>
          <Typography.Title level={1}>
            Borrower {data.borrower.id}
          </Typography.Title>
          <Typography.Paragraph type="secondary">
            {data.borrower.name} · Small-business term loan
          </Typography.Paragraph>
        </div>
      </div>
      <div className={styles.meta}>
        <Tag>Synthetic case</Tag>
        <Typography.Text type="secondary">
          Financial assessment date {formatDate(data.borrower.assessmentDate)}
        </Typography.Text>
      </div>
      {query.isRefetchError && (
        <Alert
          type="warning"
          message="Refresh failed. Showing the last loaded records."
        />
      )}
      <Row gutter={[20, 20]} className={styles.summary}>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="Overdue balance"
              value={formatMoney(data.summary.overduePaise)}
            />
            <Typography.Text type="secondary">
              Verified ledger only
            </Typography.Text>
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic title="Days overdue" value={data.summary.daysOverdue} />
            <Typography.Text type="secondary">
              Oldest unpaid instalment
            </Typography.Text>
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="Missing statements"
              value={data.summary.missingStatementMonths}
              suffix={
                data.summary.missingStatementMonths === 1 ? "month" : "months"
              }
            />
            <Typography.Text type="secondary">
              Expected completed periods
            </Typography.Text>
          </Card>
        </Col>
      </Row>
      <Tabs
        activeKey={activeTab}
        onChange={(tab) => setSearch({ tab }, { replace: true })}
        size="large"
        items={[
          { key: "overview", label: "Overview", children: overview },
          {
            key: "investigations",
            label: "Investigations",
            children: investigations,
          },
          {
            key: "evidence",
            label: "Evidence",
            children: (
              <Space
                direction="vertical"
                size="large"
                className={styles.fullWidth}
              >
                <StatementRequests key={data.reviewCase.id} data={data} />
                <Evidence data={data} caseId={data.reviewCase.id} />
              </Space>
            ),
          },
          {
            key: "activity",
            label: "Activity",
            children: <Activity data={data} />,
          },
        ]}
      />
    </section>
  );
};
