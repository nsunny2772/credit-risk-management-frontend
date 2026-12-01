import { Alert, Card, Space, Tag, Typography } from "antd";
import { useHealth } from "@src/services/health.service";
import { Button } from "@src/shared/components/Button";
import styles from "./home.module.scss";
export const Home = () => {
  const health = useHealth();
  const handleRefresh = () => {
    void health.refetch();
  };
  return (
    <main className={styles.page}>
      <Space direction="vertical" size="large" className={styles.content}>
        <div>
          <Typography.Text type="secondary">
            CREDIT RISK MANAGEMENT
          </Typography.Text>
          <Typography.Title>Credit Risk Workbench</Typography.Title>
          <Typography.Paragraph>
            Application foundation for borrower reviews and credit risk
            assessment.
          </Typography.Paragraph>
        </div>
        <Card title="Service status">
          <Space direction="vertical">
            <Tag color={health.isSuccess ? "green" : "default"}>
              {health.isPending
                ? "Checking API"
                : health.isError
                  ? "API unavailable"
                  : "API connected"}
            </Tag>
            <Tag
              color={
                health.isSuccess && health.data.database === "connected"
                  ? "green"
                  : "default"
              }
            >
              {health.isPending
                ? "Checking PostgreSQL"
                : health.isError
                  ? "PostgreSQL unavailable"
                  : health.data?.database === "connected"
                    ? "PostgreSQL connected"
                    : "PostgreSQL not configured"}
            </Tag>
            {health.isError && (
              <Alert
                type="error"
                message="Unable to reach the backend. Start the API and try again."
              />
            )}
            <Button onClick={handleRefresh} loading={health.isFetching}>
              Refresh status
            </Button>
          </Space>
        </Card>
      </Space>
    </main>
  );
};
