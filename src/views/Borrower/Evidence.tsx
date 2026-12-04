import { useState } from "react";
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Drawer,
  Space,
  Table,
  Tabs,
  Tag,
  Typography,
} from "antd";

import type { BorrowerWorkspace } from "@src/models/borrower.model";
import { DocumentSource } from "./DocumentSource";
import { formatDate, formatMoney, formatMonth } from "@src/shared/utils/format";

const labels: Record<string, string> = {
  id: "Record",
  loanId: "Loan",
  instalmentId: "Instalment",
  accountId: "Account",
  statementId: "Statement",
  amountPaise: "Amount",
  principalPaise: "Principal",
  interestPaise: "Interest",
  dueOn: "Due date",
  postedOn: "Posted date",
  receivedOn: "Received date",
  bookedOn: "Transaction date",
  sourceRef: "Source reference",
  verifiedAt: "Verified at",
  reference: "Transfer reference",
  status: "Status",
  period: "Statement period",
  product: "Product",
  openedOn: "Opened on",
  description: "Description",
};

export const Evidence = ({
  data,
  initialRecordId,
  caseId,
}: {
  data: Pick<BorrowerWorkspace, "borrower" | "evidence">;
  initialRecordId?: string;
  caseId?: string;
}) => {
  const [selected, setSelected] = useState<object | null>(
    () =>
      Object.values(data.evidence)
        .flat()
        .find((row) => row.id === initialRecordId) ?? null,
  );
  const evidence = data.evidence;
  const documentSource =
    selected &&
    "sourceRef" in selected &&
    typeof selected.sourceRef === "string"
      ? /^document:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}):page:1(?::row:([1-9]|[1-4]\d|50))?$/i.exec(
          selected.sourceRef,
        )
      : null;
  const view = (record: object) => (
    <Button type="link" onClick={() => setSelected(record)}>
      View record
    </Button>
  );
  const sourceColumn = {
    title: "",
    key: "source",
    render: (_: unknown, record: object) => view(record),
  };

  const display = (key: string, value: unknown) => {
    if (value === null) return "Not available";
    if (key.endsWith("Paise")) return formatMoney(String(value));
    if (key === "scope")
      return "Commercial bank · Non-agricultural · No restructuring or government guarantee";
    if (key === "period") return formatMonth(String(value));
    if (key.endsWith("On") || key === "verifiedAt")
      return formatDate(String(value));
    return String(value);
  };

  return (
    <>
      <Alert
        type="info"
        showIcon
        message="Evidence as of the case date"
        description="Posted repayments affect the ledger balance. Unallocated transfers and missing statements remain separate evidence."
        style={{ marginBottom: 20 }}
      />
      <Card>
        <Tabs
          tabPosition="top"
          items={[
            {
              key: "schedule",
              label: "Repayment schedule",
              children: (
                <Table
                  rowKey="id"
                  dataSource={evidence.instalments}
                  pagination={{ pageSize: 6 }}
                  scroll={{ x: 700 }}
                  columns={[
                    { title: "Loan", dataIndex: "loanId" },
                    {
                      title: "Due date",
                      dataIndex: "dueOn",
                      render: formatDate,
                    },
                    {
                      title: "Instalment",
                      render: (_, row) =>
                        formatMoney(
                          String(
                            BigInt(row.principalPaise) +
                              BigInt(row.interestPaise),
                          ),
                        ),
                    },
                    {
                      title: "Unpaid",
                      render: (_, row) => {
                        const paid = evidence.repayments
                          .filter((r) => r.instalmentId === row.id)
                          .reduce((sum, r) => sum + BigInt(r.amountPaise), 0n);
                        const remaining =
                          BigInt(row.principalPaise) +
                          BigInt(row.interestPaise) -
                          paid;
                        return (
                          <Space wrap>
                            {formatMoney(
                              String(remaining > 0n ? remaining : 0n),
                            )}
                            {remaining > 0n &&
                              row.dueOn < data.borrower.assessmentDate && (
                                <Tag color="gold">Overdue</Tag>
                              )}
                          </Space>
                        );
                      },
                    },
                    sourceColumn,
                  ]}
                />
              ),
            },
            {
              key: "repayments",
              label: "Posted repayments",
              children: (
                <Table
                  rowKey="id"
                  dataSource={evidence.repayments}
                  pagination={{ pageSize: 6 }}
                  scroll={{ x: 650 }}
                  columns={[
                    { title: "Ledger entry", dataIndex: "id" },
                    { title: "Instalment", dataIndex: "instalmentId" },
                    {
                      title: "Posted",
                      dataIndex: "postedOn",
                      render: formatDate,
                    },
                    {
                      title: "Amount",
                      dataIndex: "amountPaise",
                      render: formatMoney,
                    },
                    sourceColumn,
                  ]}
                />
              ),
            },
            {
              key: "transfers",
              label: "Unallocated transfers",
              children: (
                <Table
                  rowKey="id"
                  dataSource={evidence.transfers}
                  pagination={false}
                  scroll={{ x: 600 }}
                  columns={[
                    { title: "Reference", dataIndex: "reference" },
                    {
                      title: "Received",
                      dataIndex: "receivedOn",
                      render: formatDate,
                    },
                    {
                      title: "Amount",
                      dataIndex: "amountPaise",
                      render: formatMoney,
                    },
                    {
                      title: "Allocation",
                      render: () => <Tag color="gold">Needs verification</Tag>,
                    },
                    sourceColumn,
                  ]}
                />
              ),
            },
            {
              key: "statements",
              label: "Statement coverage",
              children: (
                <Table
                  rowKey="id"
                  dataSource={evidence.statements}
                  pagination={false}
                  scroll={{ x: 550 }}
                  columns={[
                    {
                      title: "Account",
                      dataIndex: "accountId",
                      render: (id: string) =>
                        evidence.accounts.find((a) => a.id === id)
                          ?.maskedNumber ?? id,
                    },
                    {
                      title: "Period",
                      dataIndex: "period",
                      render: formatMonth,
                    },
                    {
                      title: "Coverage",
                      dataIndex: "status",
                      render: (status: string) => (
                        <Tag color={status === "verified" ? "green" : "gold"}>
                          {status === "verified"
                            ? "Verified"
                            : status === "missing"
                              ? "Missing"
                              : "Needs verification"}
                        </Tag>
                      ),
                    },
                    sourceColumn,
                  ]}
                />
              ),
            },
            {
              key: "transactions",
              label: "Transactions",
              children: (
                <Table
                  rowKey="id"
                  dataSource={evidence.transactions}
                  pagination={{ pageSize: 6 }}
                  scroll={{ x: 600 }}
                  columns={[
                    {
                      title: "Date",
                      dataIndex: "bookedOn",
                      render: formatDate,
                    },
                    { title: "Description", dataIndex: "description" },
                    { title: "Statement", dataIndex: "statementId" },
                    {
                      title: "Amount",
                      dataIndex: "amountPaise",
                      render: formatMoney,
                    },
                    sourceColumn,
                  ]}
                />
              ),
            },
            {
              key: "loans",
              label: "Loans",
              children: (
                <Table
                  rowKey="id"
                  dataSource={evidence.loans}
                  pagination={false}
                  scroll={{ x: 550 }}
                  columns={[
                    { title: "Loan", dataIndex: "id" },
                    { title: "Product", render: () => "Business term loan" },
                    {
                      title: "Original principal",
                      dataIndex: "principalPaise",
                      render: formatMoney,
                    },
                    {
                      title: "Opened",
                      dataIndex: "openedOn",
                      render: formatDate,
                    },
                    sourceColumn,
                  ]}
                />
              ),
            },
          ]}
        />
      </Card>
      <Drawer
        title="Supporting record"
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        width={620}
      >
        {selected && (
          <>
            {"reference" in selected && (
              <Alert
                type="warning"
                showIcon
                message="Allocation needs verification"
                description="This transfer is not a posted repayment. Compare its details with the ledger before requesting an allocation review."
                style={{ marginBottom: 20 }}
              />
            )}
            <Descriptions
              column={1}
              layout="vertical"
              items={Object.entries(selected).map(([key, value]) => ({
                key,
                label: labels[key] ?? key,
                children: (
                  <Typography.Text style={{ overflowWrap: "anywhere" }}>
                    {display(key, value)}
                  </Typography.Text>
                ),
              }))}
            />
            {caseId && documentSource && (
              <DocumentSource
                caseId={caseId}
                documentId={documentSource[1]!}
                row={documentSource[2]}
              />
            )}
            {"reference" in selected && (
              <>
                <Typography.Title level={5}>
                  Verified repayment ledger
                </Typography.Title>
                <Table
                  size="small"
                  rowKey="id"
                  dataSource={evidence.repayments}
                  pagination={false}
                  columns={[
                    { title: "Instalment", dataIndex: "instalmentId" },
                    {
                      title: "Posted",
                      dataIndex: "postedOn",
                      render: formatDate,
                    },
                    {
                      title: "Amount",
                      dataIndex: "amountPaise",
                      render: formatMoney,
                    },
                  ]}
                />
              </>
            )}
          </>
        )}
      </Drawer>
    </>
  );
};
