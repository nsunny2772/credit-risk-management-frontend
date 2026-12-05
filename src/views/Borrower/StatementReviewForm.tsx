import { useRef, useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Form,
  Input,
  Space,
  Tag,
  Typography,
} from "antd";

import type {
  ExtractedField,
  StatementExtraction,
  StatementValues,
  StatementVerification,
} from "@src/models/statement-extraction.model";
import { useVerifyStatement } from "@src/services/statement-extraction.service";
import {
  statementMoneyToPaise,
  statementPaiseToMoney,
} from "@src/shared/utils/statement-money";

interface Draft {
  borrowerId: string;
  accountId: string;
  period: string;
  currency: string;
  opening: string;
  closing: string;
  transactions: {
    bookedOn: string;
    amount: string;
    description: string;
    page: 1;
    row: number;
  }[];
  confirmed: boolean;
}

const moneyRule = {
  validator: async (_rule: unknown, value: string) => {
    statementMoneyToPaise(value ?? "");
  },
};

export const SourceHint = ({
  field,
  onSource,
}: {
  field: ExtractedField;
  onSource: (ids: number[]) => void;
}) => (
  <Space size="small">
    <Tag color={field.uncertain ? "orange" : "default"}>
      {field.confidence === null
        ? "Not read"
        : `${Math.floor(field.confidence * 1000) / 10}% confidence`}
    </Tag>
    {field.regionIds.length > 0 && (
      <Button
        size="small"
        type="link"
        disabled={false}
        onClick={() => onSource(field.regionIds)}
      >
        Show source
      </Button>
    )}
  </Space>
);

export const StatementReviewForm = ({
  caseId,
  documentId,
  extraction,
  ready,
  verification,
  onSource,
}: {
  caseId: string;
  documentId: string;
  extraction: StatementExtraction;
  ready: boolean;
  verification: StatementVerification | undefined;
  onSource: (ids: number[]) => void;
}) => {
  const result = extraction.result!;
  const [form] = Form.useForm<Draft>();
  const mutation = useVerifyStatement();
  const attempt = useRef<{ fingerprint: string; key: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const values = verification?.values;
  const initial: Draft = {
    borrowerId: values?.borrowerId ?? result.borrowerId.value ?? "",
    accountId: values?.accountId ?? result.accountId.value ?? "",
    period: values?.period ?? result.period.value ?? "",
    currency: values?.currency ?? result.currency.value ?? "",
    opening: statementPaiseToMoney(
      values?.openingPaise ?? result.openingPaise.value,
    ),
    closing: statementPaiseToMoney(
      values?.closingPaise ?? result.closingPaise.value,
    ),
    transactions: values
      ? values.transactions.map((row) => ({
          ...row,
          amount: statementPaiseToMoney(row.amountPaise),
        }))
      : result.transactions.map((row) => ({
          page: 1,
          row: row.row,
          bookedOn: row.bookedOn.value ?? "",
          description: row.description.value ?? "",
          amount: statementPaiseToMoney(row.amountPaise.value),
        })),
    confirmed: Boolean(verification),
  };
  const save = async (draft: Draft) => {
    setError(null);
    let submitting = false;
    try {
      if (!draft.transactions?.length)
        throw new Error(
          "Enter at least one transaction from the original statement.",
        );
      const payload: StatementValues = {
        borrowerId: draft.borrowerId.trim(),
        accountId: draft.accountId.trim(),
        period: draft.period,
        currency: "INR",
        openingPaise: statementMoneyToPaise(draft.opening),
        closingPaise: statementMoneyToPaise(draft.closing),
        transactions: draft.transactions.map((row) => ({
          bookedOn: row.bookedOn,
          description: row.description.trim(),
          amountPaise: statementMoneyToPaise(row.amount),
          page: 1,
          row: row.row,
        })),
      };
      const closing = payload.transactions.reduce(
        (sum, row) => sum + BigInt(row.amountPaise),
        BigInt(payload.openingPaise),
      );
      if (closing !== BigInt(payload.closingPaise))
        throw new Error(
          "Opening balance and transactions must reconcile with the closing balance.",
        );
      const fingerprint = JSON.stringify({
        extractionId: extraction.id,
        ...payload,
      });
      if (attempt.current?.fingerprint !== fingerprint)
        attempt.current = { fingerprint, key: crypto.randomUUID() };
      submitting = true;
      await mutation.mutateAsync({
        caseId,
        documentId,
        extractionId: extraction.id,
        values: payload,
        requestKey: attempt.current.key,
      });
      attempt.current = null;
    } catch (failure) {
      setError(
        submitting
          ? "Verification could not be saved. Check the reviewed fields and connection, then retry."
          : failure instanceof Error && !("isAxiosError" in failure)
            ? failure.message
            : "Verification could not be saved. Check the reviewed fields and connection, then retry.",
      );
    }
  };
  return (
    <Space direction="vertical" style={{ width: "100%" }}>
      {verification && (
        <Alert
          type="success"
          message="Statement verified"
          description={`Recorded ${new Date(verification.verifiedAt).toLocaleString()}. Rerun the assessment to record updated observations.`}
        />
      )}
      {error && <Alert type="error" message={error} />}
      <Form
        form={form}
        layout="vertical"
        initialValues={initial}
        disabled={Boolean(verification) || mutation.isPending}
        onFinish={(draft) => void save(draft)}
      >
        <Form.Item
          label="Borrower ID"
          name="borrowerId"
          rules={[{ required: true }]}
          extra={<SourceHint field={result.borrowerId} onSource={onSource} />}
        >
          <Input />
        </Form.Item>
        <Form.Item
          label="Account ID"
          name="accountId"
          rules={[{ required: true }]}
          extra={<SourceHint field={result.accountId} onSource={onSource} />}
        >
          <Input />
        </Form.Item>
        <Form.Item
          label="Statement period"
          name="period"
          rules={[{ required: true }]}
          extra={<SourceHint field={result.period} onSource={onSource} />}
        >
          <Input type="date" />
        </Form.Item>
        <Form.Item
          label="Currency"
          name="currency"
          rules={[
            { required: true },
            { pattern: /^INR$/, message: "The synthetic account uses INR." },
          ]}
          extra={<SourceHint field={result.currency} onSource={onSource} />}
        >
          <Input />
        </Form.Item>
        <Form.Item
          label="Opening balance (INR)"
          name="opening"
          rules={[{ required: true }, moneyRule]}
          extra={<SourceHint field={result.openingPaise} onSource={onSource} />}
        >
          <Input />
        </Form.Item>
        <Form.Item
          label="Closing balance (INR)"
          name="closing"
          rules={[{ required: true }, moneyRule]}
          extra={<SourceHint field={result.closingPaise} onSource={onSource} />}
        >
          <Input />
        </Form.Item>
        <Typography.Title level={5}>Statement transactions</Typography.Title>
        <Typography.Paragraph type="secondary">
          Credits are positive; debits are negative. These are account
          transactions, not posted loan repayments.
        </Typography.Paragraph>
        <Form.List name="transactions">
          {(fields, { add, remove }) => (
            <>
              {fields.map((field) => {
                const rowId = form.getFieldValue([
                  "transactions",
                  field.name,
                  "row",
                ]) as number;
                const source = result.transactions.find(
                  (row) => row.row === rowId,
                );
                return (
                  <div
                    key={field.key}
                    style={{ borderBottom: "1px solid #eee", marginBottom: 16 }}
                  >
                    <Tag>Page 1 · row {rowId}</Tag>
                    <Form.Item hidden name={[field.name, "row"]}>
                      <Input />
                    </Form.Item>
                    <Form.Item
                      label={`Transaction ${field.name + 1} date`}
                      name={[field.name, "bookedOn"]}
                      rules={[{ required: true }]}
                      extra={
                        source && (
                          <SourceHint
                            field={source.bookedOn}
                            onSource={onSource}
                          />
                        )
                      }
                    >
                      <Input type="date" />
                    </Form.Item>
                    <Form.Item
                      label={`Transaction ${field.name + 1} description`}
                      name={[field.name, "description"]}
                      rules={[{ required: true, max: 200 }]}
                      extra={
                        source && (
                          <SourceHint
                            field={source.description}
                            onSource={onSource}
                          />
                        )
                      }
                    >
                      <Input />
                    </Form.Item>
                    <Form.Item
                      label={`Transaction ${field.name + 1} amount (INR)`}
                      name={[field.name, "amount"]}
                      rules={[{ required: true }, moneyRule]}
                      extra={
                        source && (
                          <SourceHint
                            field={source.amountPaise}
                            onSource={onSource}
                          />
                        )
                      }
                    >
                      <Input />
                    </Form.Item>
                    {!verification && (
                      <Button onClick={() => remove(field.name)}>
                        Remove row {rowId}
                      </Button>
                    )}
                  </div>
                );
              })}
              {!verification && fields.length < 50 && (
                <Button
                  onClick={() => {
                    const rows = form.getFieldValue("transactions") ?? [];
                    add({
                      page: 1,
                      row:
                        Math.max(
                          0,
                          ...rows.map(
                            (row: Draft["transactions"][number]) => row.row,
                          ),
                        ) + 1,
                      bookedOn: "",
                      description: "",
                      amount: "",
                    });
                  }}
                >
                  Add missing transaction row
                </Button>
              )}
            </>
          )}
        </Form.List>
        {!verification && (
          <>
            <Form.Item
              name="confirmed"
              valuePropName="checked"
              rules={[
                {
                  validator: async (_rule, value) => {
                    if (value !== true)
                      throw new Error(
                        "Confirm that you checked the original statement.",
                      );
                  },
                },
              ]}
            >
              <Checkbox>
                I checked the account, period, balances and every transaction
                against the original statement.
              </Checkbox>
            </Form.Item>
            <Button
              type="primary"
              htmlType="submit"
              disabled={!ready}
              loading={mutation.isPending}
            >
              Verify statement
            </Button>
          </>
        )}
      </Form>
    </Space>
  );
};
