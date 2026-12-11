import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Table,
} from "antd";
import { Link, useNavigate } from "react-router-dom";

import api, {
  workbenchError,
  workbenchPreview,
} from "@src/services/credit-workbench.service";
import { PREVIEW_APPLICATIONS } from "@src/constants/workbench.constants";
import {
  PageHeading,
  RequestState,
  Status,
} from "@src/shared/components/workbenchUi";
import { formatMoney } from "@src/shared/utils/format";
import { statementMoneyToPaise } from "@src/shared/utils/statement-money";
import type { ApplicationCreate } from "@src/types/credit-workbench.types";
import type { ApplicationFormValues } from "@src/types/workbench-ui.types";

const ApplicationsPage = () => {
  const cache = useQueryClient();
  const navigate = useNavigate();
  const [after, setAfter] = useState<string>();
  const [cursors, setCursors] = useState<(string | undefined)[]>([]);
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [requestKey, setRequestKey] = useState(() => crypto.randomUUID());
  const [form] = Form.useForm<ApplicationFormValues>();
  const applications = useQuery({
    queryKey: ["cw", "applications", after],
    queryFn: () => api.applications({ after }),
    enabled: !workbenchPreview,
  });
  const create = useMutation({
    mutationFn: (input: ApplicationCreate) => api.createApplication(input),
    onSuccess: async (record) => {
      await cache.invalidateQueries({ queryKey: ["cw", "applications"] });
      setShowCreate(false);
      navigate(`/applications/${record.id}`);
    },
  });
  const records = workbenchPreview
    ? PREVIEW_APPLICATIONS
    : (applications.data?.applications ?? []);
  const rows = records.filter((record) =>
    record.borrowerName.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <>
      <PageHeading
        eyebrow="LOAN ORIGINATION"
        title="Loan applications"
        description="Prepare evidence and investigate new loan requests before human review."
        action={
          <Button type="primary" onClick={() => setShowCreate(true)}>
            + New application
          </Button>
        }
      />
      <Card>
        <div className="cw-toolbar">
          <Input.Search
            aria-label="Search current application page"
            placeholder="Search borrowers on this page"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            style={{ maxWidth: 340 }}
          />
          <span className="cw-muted">
            {records.length} applications on this page
          </span>
        </div>
        <RequestState
          loading={applications.isFetching}
          error={applications.error}
          retry={() => void applications.refetch()}
        />
        <Table
          rowKey="id"
          dataSource={rows}
          pagination={false}
          scroll={{ x: 700 }}
          columns={[
            {
              title: "Borrower",
              render: (_, row) => (
                <Link to={`/applications/${row.id}`}>
                  <strong>{row.borrowerName}</strong>
                  <div className="cw-muted">
                    {row.borrowerType.replaceAll("_", " ")}
                  </div>
                </Link>
              ),
            },
            {
              title: "Requested",
              render: (_, row) => formatMoney(row.requestedAmountPaise),
            },
            { title: "Term", render: (_, row) => `${row.termMonths} months` },
            { title: "Product", dataIndex: "productCode" },
            {
              title: "Status",
              render: (_, row) => <Status value={row.status} />,
            },
            {
              title: "",
              render: (_, row) => (
                <Link to={`/applications/${row.id}`}>Open workspace →</Link>
              ),
            },
          ]}
        />
        <Space className="cw-section">
          <Button
            disabled={!cursors.length}
            onClick={() => {
              setAfter(cursors.at(-1));
              setCursors(cursors.slice(0, -1));
            }}
          >
            Previous
          </Button>
          <Button
            disabled={!applications.data?.nextCursor}
            onClick={() => {
              setCursors([...cursors, after]);
              setAfter(applications.data?.nextCursor ?? undefined);
            }}
          >
            Next
          </Button>
        </Space>
      </Card>
      <Modal
        title="Create a loan application"
        open={showCreate}
        onCancel={() => {
          if (!create.isPending) setShowCreate(false);
        }}
        footer={null}
        destroyOnHidden
      >
        <Form
          form={form}
          layout="vertical"
          disabled={create.isPending}
          initialValues={{ borrowerType: "company", termMonths: 36 }}
          onValuesChange={() => {
            if (!create.isPending) {
              setRequestKey(crypto.randomUUID());
              create.reset();
            }
          }}
          onFinish={(values: ApplicationFormValues) => {
            const amount = statementMoneyToPaise(values.amount);
            if (!amount || !/^[1-9]\d{0,14}$/.test(amount)) {
              form.setFields([
                {
                  name: "amount",
                  errors: [
                    "Enter a positive amount within the supported limit",
                  ],
                },
              ]);
              return;
            }
            create.mutate({
              requestKey,
              input: {
                borrowerName: values.borrowerName,
                borrowerType: values.borrowerType,
                productCode: values.productCode,
                requestedAmountPaise: amount,
                termMonths: values.termMonths,
                purpose: values.purpose,
                currency: "INR",
              },
            });
          }}
        >
          <Form.Item
            label="Borrower name"
            name="borrowerName"
            rules={[{ required: true, max: 200 }]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            label="Borrower type"
            name="borrowerType"
            rules={[{ required: true }]}
          >
            <Select
              options={[
                "individual",
                "sole_proprietor",
                "partnership",
                "company",
              ].map((value) => ({ value, label: value.replaceAll("_", " ") }))}
            />
          </Form.Item>
          <Form.Item
            label="Loan product"
            name="productCode"
            rules={[{ required: true, max: 100 }]}
          >
            <Input placeholder="SME_TERM" />
          </Form.Item>
          <Space align="start" wrap>
            <Form.Item
              label="Requested amount (₹)"
              name="amount"
              rules={[{ required: true }]}
            >
              <Input inputMode="decimal" placeholder="1500000.00" />
            </Form.Item>
            <Form.Item
              label="Term (months)"
              name="termMonths"
              rules={[{ required: true }]}
            >
              <InputNumber min={1} max={600} precision={0} />
            </Form.Item>
          </Space>
          <Form.Item
            label="Purpose"
            name="purpose"
            rules={[{ required: true, max: 2000 }]}
          >
            <Input.TextArea rows={3} />
          </Form.Item>
          {create.isError && (
            <Alert type="error" message={workbenchError(create.error)} />
          )}
          <Button
            type="primary"
            htmlType="submit"
            disabled={workbenchPreview}
            loading={create.isPending}
          >
            Create application
          </Button>
        </Form>
      </Modal>
    </>
  );
};
export default ApplicationsPage;
