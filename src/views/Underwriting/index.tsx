import { useState } from "react";
import {
  Alert,
  Button,
  Card,
  Col,
  Descriptions,
  Empty,
  Form,
  Input,
  Layout,
  Modal,
  Row,
  Select,
  Space,
  Spin,
  Table,
  Tag,
  Typography,
} from "antd";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { authConfigured, getAuthClient } from "@src/services/auth.service";
import { underwritingApi } from "@src/services/underwriting.service";
import { formatMoney, formatDateTime } from "@src/shared/utils/format";
import { ApplicationForm } from "./ApplicationForm";
import { DocumentUploads } from "./DocumentUploads";
import { SignIn } from "./SignIn";

export const UnderwritingWorkspace = ({ subject }: { subject: string }) => {
  const client = useQueryClient();
  const [organizationId, setOrganizationId] = useState<string>();
  const [applicationId, setApplicationId] = useState<string>();
  const [after, setAfter] = useState<string>();
  const [showCreate, setShowCreate] = useState(false);
  const organizations = useQuery({
    queryKey: ["underwriting", subject, "organizations"],
    queryFn: underwritingApi.organizations,
  });
  const selected = organizations.data?.find((row) => row.id === organizationId);
  const applications = useQuery({
    queryKey: ["underwriting", subject, organizationId, "applications", after],
    queryFn: () => underwritingApi.applications(organizationId!, after),
    enabled: Boolean(selected),
  });
  const workspace = useQuery({
    queryKey: ["underwriting", subject, organizationId, applicationId],
    queryFn: () => underwritingApi.application(organizationId!, applicationId!),
    enabled: Boolean(selected && applicationId),
  });
  const organization = useMutation({
    mutationFn: underwritingApi.createOrganization,
    onSuccess: async (row) => {
      await client.invalidateQueries({
        queryKey: ["underwriting", subject, "organizations"],
      });
      setOrganizationId(row.id);
      setApplicationId(undefined);
    },
  });
  if (organizations.isPending)
    return <Spin aria-label="Loading organizations" />;
  if (organizations.isError)
    return (
      <Alert
        type="error"
        message="Organizations could not be loaded"
        action={
          <Button onClick={() => void organizations.refetch()}>Retry</Button>
        }
      />
    );
  return (
    <Space direction="vertical" size="large" style={{ width: "100%" }}>
      <Typography.Title level={2}>Loan applications</Typography.Title>
      <Typography.Paragraph type="secondary">
        Assess new loan requests against your institution's approved policies.
        Final lending decisions stay with authorized analysts.
      </Typography.Paragraph>
      <Space wrap>
        <Select
          aria-label="Organization"
          placeholder="Select an organization"
          value={organizationId}
          style={{ minWidth: 280 }}
          options={organizations.data.map((row) => ({
            value: row.id,
            label: row.name,
          }))}
          onChange={(id) => {
            setOrganizationId(id);
            setApplicationId(undefined);
            setAfter(undefined);
            setShowCreate(false);
          }}
        />
        {selected && <Tag>{selected.role}</Tag>}
      </Space>
      {!organizations.data.length && (
        <Card title="Register your financial institution">
          {organization.isError && (
            <Alert type="error" message="Organization could not be created" />
          )}
          <Form
            layout="vertical"
            onFinish={(values) => organization.mutate(values.name)}
          >
            <Form.Item
              label="Organization name"
              name="name"
              rules={[{ required: true, max: 200 }]}
            >
              <Input />
            </Form.Item>
            <Button
              htmlType="submit"
              type="primary"
              loading={organization.isPending}
            >
              Create organization
            </Button>
          </Form>
        </Card>
      )}
      {!selected && Boolean(organizations.data.length) && (
        <Empty description="Select an organization to view its applications" />
      )}
      {selected && (
        <DocumentUploads
          key={organizationId + "-policies"}
          subject={subject}
          organizationId={organizationId!}
          role={selected.role}
          type="policy"
        />
      )}
      {selected && (
        <>
          <Card
            title="Applications"
            extra={
              ["owner", "admin", "analyst"].includes(selected.role) && (
                <Button type="primary" onClick={() => setShowCreate(true)}>
                  New application
                </Button>
              )
            }
          >
            {applications.isError ? (
              <Alert
                type="error"
                message="Applications are unavailable. Check your organization access."
                action={
                  <Button onClick={() => void applications.refetch()}>
                    Retry
                  </Button>
                }
              />
            ) : (
              <Table
                rowKey="id"
                loading={applications.isPending}
                dataSource={applications.data?.applications ?? []}
                pagination={false}
                columns={[
                  {
                    title: "Borrower",
                    dataIndex: "borrowerName",
                    render: (name: string, row) => (
                      <Button
                        type="link"
                        onClick={() => setApplicationId(row.id)}
                      >
                        {name}
                      </Button>
                    ),
                  },
                  { title: "Loan product", dataIndex: "productCode" },
                  {
                    title: "Requested amount",
                    dataIndex: "requestedAmountPaise",
                    render: (value: string) => formatMoney(value),
                  },
                  {
                    title: "Term",
                    dataIndex: "termMonths",
                    render: (months: number) => `${months} months`,
                  },
                  {
                    title: "Status",
                    dataIndex: "status",
                    render: (value: string) => (
                      <Tag>{value.replaceAll("_", " ")}</Tag>
                    ),
                  },
                ]}
              />
            )}
            <Space>
              {after && (
                <Button onClick={() => setAfter(undefined)}>First page</Button>
              )}
              {applications.data?.nextCursor && (
                <Button
                  onClick={() => setAfter(applications.data!.nextCursor!)}
                >
                  Next page
                </Button>
              )}
            </Space>
          </Card>
          <Modal
            title="New loan application"
            open={showCreate}
            footer={null}
            destroyOnHidden
            onCancel={() => setShowCreate(false)}
          >
            {showCreate && (
              <ApplicationForm
                key={organizationId}
                organizationId={organizationId!}
                onCreated={(id) => {
                  setShowCreate(false);
                  setApplicationId(id);
                  void client.invalidateQueries({
                    queryKey: [
                      "underwriting",
                      subject,
                      organizationId,
                      "applications",
                    ],
                  });
                }}
              />
            )}
          </Modal>
        </>
      )}
      {selected && applicationId && workspace.data && (
        <DocumentUploads
          key={organizationId + "-" + applicationId}
          subject={subject}
          organizationId={organizationId!}
          role={selected.role}
          type="borrower"
          applicationId={applicationId}
        />
      )}
      {selected && applicationId && (
        <Card title="Application workspace">
          {workspace.isPending ? (
            <Spin />
          ) : workspace.isError ? (
            <Alert type="error" message="Application could not be loaded" />
          ) : (
            workspace.data && (
              <>
                <Descriptions
                  column={{ xs: 1, md: 2 }}
                  items={[
                    {
                      key: "borrower",
                      label: "Borrower",
                      children: workspace.data.application.borrowerName,
                    },
                    {
                      key: "amount",
                      label: "Requested loan",
                      children: formatMoney(
                        workspace.data.application.requestedAmountPaise,
                      ),
                    },
                    {
                      key: "created",
                      label: "Created",
                      children: formatDateTime(
                        workspace.data.application.createdAt,
                      ),
                    },
                    {
                      key: "score",
                      label: "Credit risk score",
                      children: workspace.data.score.value ?? "Not configured",
                    },
                    {
                      key: "eligibility",
                      label: "Eligibility",
                      children:
                        workspace.data.eligibility.recommendation ??
                        "Not evaluated",
                    },
                  ]}
                />
                <Alert
                  type="info"
                  message={workspace.data.score.reason}
                  description="No arbitrary scoring weights or eligibility thresholds are applied."
                />
                <Typography.Title level={4}>
                  Specialized investigations
                </Typography.Title>
                <Row gutter={[16, 16]}>
                  {workspace.data.agents.map((agent) => (
                    <Col xs={24} md={12} key={agent.id}>
                      <Card size="small" title={agent.name}>
                        <Tag>
                          {agent.status === "not_configured"
                            ? "Awaiting workflow setup"
                            : agent.status}
                        </Tag>
                      </Card>
                    </Col>
                  ))}
                </Row>
                <Typography.Title level={4}>Readiness</Typography.Title>
                <ul>
                  {workspace.data.limitations.map((text) => (
                    <li key={text}>{text}</li>
                  ))}
                </ul>
              </>
            )
          )}
        </Card>
      )}
    </Space>
  );
};

export const Underwriting = () => {
  const client = useQueryClient();
  const session = useQuery({
    queryKey: ["identity", "session"],
    queryFn: async () => {
      const result = await getAuthClient().getSession();
      if (result.error) throw new Error("Session could not be checked");
      return result.data;
    },
    enabled: authConfigured,
    retry: false,
  });
  const signOut = useMutation({
    mutationFn: async () => {
      const result = await getAuthClient().signOut();
      if (result.error) throw new Error("Sign-out failed");
    },
    onSuccess: async () => {
      await client.cancelQueries({ queryKey: ["underwriting"] });
      client.removeQueries({ queryKey: ["underwriting"] });
      client.setQueryData(["identity", "session"], null);
    },
  });
  return (
    <Layout style={{ minHeight: "100vh" }}>
      <Layout.Header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Typography.Title level={4} style={{ color: "white", margin: 0 }}>
          Credit Risk Workbench
        </Typography.Title>
        {session.data?.user && (
          <Button loading={signOut.isPending} onClick={() => signOut.mutate()}>
            Sign out
          </Button>
        )}
      </Layout.Header>
      <Layout.Content
        style={{ maxWidth: 1280, width: "100%", margin: "0 auto", padding: 24 }}
      >
        {!authConfigured ? (
          <Alert
            type="info"
            message="Organization sign-in is not configured"
            description="Configure the Neon Auth service before using the underwriting workspace."
          />
        ) : session.isPending ? (
          <Spin />
        ) : session.isError ? (
          <Alert
            type="error"
            message="Your session could not be checked"
            action={
              <Button onClick={() => void session.refetch()}>Retry</Button>
            }
          />
        ) : !session.data?.user ? (
          <SignIn
            onSignedIn={() => {
              client.removeQueries({ queryKey: ["underwriting"] });
              void session.refetch();
            }}
          />
        ) : (
          <UnderwritingWorkspace
            key={session.data.user.id}
            subject={session.data.user.id}
          />
        )}
        {signOut.isError && (
          <Alert
            type="error"
            message="Sign-out failed. Retry to end your session."
          />
        )}
      </Layout.Content>
    </Layout>
  );
};
