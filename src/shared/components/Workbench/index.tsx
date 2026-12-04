import { Layout, Menu, Tag, Typography } from "antd";
import { Link, Outlet, useLocation } from "react-router-dom";

import styles from "./workbench.module.scss";

export const Workbench = () => {
  const location = useLocation();
  const selected = location.pathname.startsWith("/borrowers")
    ? "/borrowers/B-2084"
    : location.pathname;

  return (
    <Layout className={styles.layout}>
      <Layout.Sider
        width={248}
        breakpoint="lg"
        collapsedWidth={0}
        className={styles.sidebar}
      >
        <Link className={styles.brand} to="/">
          <span className={styles.mark} aria-hidden="true">
            ▥
          </span>
          <span>
            Credit Risk
            <span className={styles.brandSub}>Analyst workbench</span>
          </span>
        </Link>
        <div className={styles.navLabel}>WORKSPACE</div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[selected]}
          items={[
            { key: "/", label: <Link to="/">Portfolio</Link> },
            {
              key: "/borrowers/B-2084",
              label: <Link to="/borrowers/B-2084">Borrower workspace</Link>,
            },
            {
              key: "/review-queue",
              label: <Link to="/review-queue">Review queue</Link>,
            },
            { key: "/audit", label: <Link to="/audit">Audit log</Link> },
            { key: "/policies", label: <Link to="/policies">Policies</Link> },
          ]}
        />
        <div className={styles.sidebarFoot}>
          <span className={styles.statusDot} /> Synthetic records only
        </div>
      </Layout.Sider>
      <Layout>
        <Layout.Header className={styles.header}>
          <Typography.Text type="secondary">
            SMALL BUSINESS · CREDIT MONITORING
          </Typography.Text>
          <div className={styles.identity}>
            <Tag color="blue">Demo environment</Tag>
            <span className={styles.avatar}>AN</span>
          </div>
        </Layout.Header>
        <Layout.Content className={styles.content}>
          <Outlet />
        </Layout.Content>
      </Layout>
    </Layout>
  );
};
