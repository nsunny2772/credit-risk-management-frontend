import {
  Alert,
  Button,
  Card,
  Col,
  Descriptions,
  Empty,
  Row,
  Skeleton,
  Space,
  Statistic,
  Tabs,
  Tag,
  Tooltip,
  Typography,
} from "antd";
import { Link, useParams } from "react-router-dom";

import { useBorrower } from "@src/services/borrower.service";
import { formatDate, formatMoney } from "@src/shared/utils/format";
import styles from "./borrower.module.scss";

export const Borrower = () => {
  const { borrowerId = "" } = useParams();
  const query = useBorrower(borrowerId);

  if (query.isPending)
    return (
      <Card>
        <Skeleton active paragraph={{ rows: 8 }} />
      </Card>
    );
  if (query.isError)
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
      <Card title="Policy assessment" extra={<Tag>Not yet run</Tag>}>
        <Typography.Paragraph>
          RBI term-loan overdue criterion
        </Typography.Paragraph>
        <Typography.Paragraph type="secondary">
          The balances above come from verified repayment records. No policy
          assessment has been saved yet.
        </Typography.Paragraph>
        <Space wrap>
          <Tag>Axis-specific checks: Not configured</Tag>
          <Link to="/policies">View policy sources →</Link>
        </Space>
      </Card>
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
    <Row gutter={[20, 20]}>
      {["Repayment agent", "Cash-flow agent"].map((name) => (
        <Col xs={24} md={12} key={name}>
          <Card title={name} extra={<Tag>Not started</Tag>}>
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="No investigation findings yet"
            />
          </Card>
        </Col>
      ))}
    </Row>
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
        <Tooltip title="Investigations are not available yet">
          <Button type="primary" size="large" disabled>
            Run investigation
          </Button>
        </Tooltip>
      </div>
      <div className={styles.meta}>
        <Tag>Synthetic case</Tag>
        <Typography.Text type="secondary">
          Evidence as of {formatDate(data.borrower.assessmentDate)}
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
              suffix="month"
            />
            <Typography.Text type="secondary">
              Expected completed periods
            </Typography.Text>
          </Card>
        </Col>
      </Row>
      <Tabs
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
              <Card>
                <Empty description="Evidence views will be available shortly" />
              </Card>
            ),
          },
          {
            key: "activity",
            label: "Activity",
            children: (
              <Card>
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="No assessment or investigation runs recorded"
                />
              </Card>
            ),
          },
        ]}
      />
    </section>
  );
};
