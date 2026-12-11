import { lazy, Suspense } from "react";
import { Alert, ConfigProvider, Layout, Menu, Tag } from "antd";
import { Link, Route, Routes, useLocation, useParams } from "react-router-dom";

import { workbenchPreview } from "@src/services/credit-workbench.service";
import "./workbench.scss";

const OverviewPage = lazy(() => import("./OverviewPage"));
const PoliciesPage = lazy(() => import("./PoliciesPage"));
const ApplicationsPage = lazy(() => import("./ApplicationsPage"));
const ApplicationWorkspace = lazy(() => import("./ApplicationWorkspace"));
const ReviewPage = lazy(() => import("./ReviewPage"));

const AuditPage = lazy(() => import("./AuditPage"));
const OperationsPage = lazy(() => import("./OperationsPage"));
const ApplicationWorkspaceRoute = () => {
  const { applicationId } = useParams();
  return <ApplicationWorkspace key={applicationId} />;
};

const navigation = [
  { key: "/", label: "Overview", symbol: "◈" },
  { key: "/policies", label: "Policies", symbol: "▤" },
  { key: "/applications", label: "Applications", symbol: "▦" },
  { key: "/review", label: "Review & reports", symbol: "✓" },
  { key: "/audit", label: "Review audit", symbol: "≡" },
  { key: "/operations", label: "Operations", symbol: "◇" },
];
const CreditWorkbench = () => {
  const location = useLocation();
  const selected =
    navigation.find(
      (item) => item.key !== "/" && location.pathname.startsWith(item.key),
    )?.key ?? "/";
  return (
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: "#17171c",
          colorLink: "#1863dc",
          colorBgLayout: "#ffffff",
          colorText: "#212121",
          colorTextSecondary: "#616161",
          colorBorder: "#d9d9dd",
          borderRadius: 8,
          fontFamily: "Unica77 Cohere Web, Inter, Arial, system-ui, sans-serif",
        },
        components: {
          Button: { borderRadius: 32, controlHeight: 44 },
          Card: { headerFontSize: 20 },
        },
      }}
    >
      <Layout className="cw-shell">
        <Layout.Sider
          className="cw-sidebar"
          width={224}
          breakpoint="lg"
          collapsedWidth={0}
        >
          <Link to="/" className="cw-brand">
            <span className="cw-brand-mark">C</span>
            <span>
              Credit<span className="cw-brand-subtitle">ANALYST WORKBENCH</span>
            </span>
          </Link>
          <div className="cw-nav-caption">WORKSPACE</div>
          <Menu
            theme="dark"
            selectedKeys={[selected]}
            items={navigation.map((item) => ({
              key: item.key,
              label: (
                <Link to={item.key}>
                  <span className="cw-nav-symbol">{item.symbol}</span>
                  {item.label}
                </Link>
              ),
            }))}
          />
          <div className="cw-sidebar-footer">
            <span className="cw-live-dot" />
            Human-led decisions
            <p>Evidence first. Every assessment preserved.</p>
          </div>
        </Layout.Sider>
        <Layout>
          <header className="cw-topbar">
            <span>
              Credit risk /{" "}
              <strong>
                {navigation.find((item) => item.key === selected)?.label}
              </strong>
            </span>
            <Tag color={workbenchPreview ? "gold" : "blue"}>
              {workbenchPreview ? "Preview workspace" : "Backend workspace"}
            </Tag>
          </header>
          <Layout.Content className="cw-content">
            {workbenchPreview && (
              <Alert
                className="cw-preview"
                type="info"
                showIcon
                message="UI preview — sample records only"
                description="Explore the screens and forms. Uploads, investigations and saved decisions stay disabled until the backend workspace is configured."
              />
            )}
            <Suspense fallback={<div role="status">Loading workspace…</div>}>
              <Routes>
                <Route path="/" element={<OverviewPage />} />
                <Route path="/policies" element={<PoliciesPage />} />
                <Route path="/applications" element={<ApplicationsPage />} />
                <Route
                  path="/applications/:applicationId"
                  element={<ApplicationWorkspaceRoute />}
                />
                <Route path="/review" element={<ReviewPage />} />
                <Route path="/audit" element={<AuditPage />} />
                <Route path="/operations" element={<OperationsPage />} />
                <Route
                  path="*"
                  element={
                    <div>
                      Page not found. <Link to="/">Return to overview</Link>
                    </div>
                  }
                />
              </Routes>
            </Suspense>
            <footer className="cw-footer">
              Decision support for bank analysts{" "}
              <span>Final lending decisions require human review.</span>
            </footer>
          </Layout.Content>
        </Layout>
      </Layout>
    </ConfigProvider>
  );
};
export default CreditWorkbench;
