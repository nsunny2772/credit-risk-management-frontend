import { useState } from "react";
import { Alert, Button, Form, Input, InputNumber, Select } from "antd";
import { useMutation } from "@tanstack/react-query";

import { underwritingApi } from "@src/services/underwriting.service";
import { statementMoneyToPaise } from "@src/shared/utils/statement-money";

export const ApplicationForm = ({
  organizationId,
  onCreated,
}: {
  organizationId: string;
  onCreated: (id: string) => void;
}) => {
  const [key, setKey] = useState(() => crypto.randomUUID());
  const create = useMutation({
    mutationFn: async (values: {
      borrowerName: string;
      borrowerType: string;
      productCode: string;
      amount: string;
      termMonths: number;
      purpose: string;
    }) => {
      const amount = statementMoneyToPaise(values.amount);
      if (!amount || amount.startsWith("-") || BigInt(amount) <= 0n)
        throw new Error("Enter a positive loan amount");
      return underwritingApi.createApplication(
        organizationId,
        {
          borrowerName: values.borrowerName,
          borrowerType: values.borrowerType,
          productCode: values.productCode,
          requestedAmountPaise: amount,
          termMonths: values.termMonths,
          purpose: values.purpose,
          currency: "INR",
        },
        key,
      );
    },
    onSuccess: (row) => onCreated(row.id),
  });
  return (
    <>
      {create.isError && (
        <Alert
          type="error"
          role="alert"
          message="Application could not be saved. Check your access and loan details, then retry."
        />
      )}
      <Form
        layout="vertical"
        onValuesChange={() => {
          if (!create.isPending) {
            setKey(crypto.randomUUID());
            create.reset();
          }
        }}
        onFinish={(values) => create.mutate(values)}
        initialValues={{ borrowerType: "company", termMonths: 12 }}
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
          label="Loan product code"
          name="productCode"
          rules={[{ required: true, max: 100 }]}
          extra="Use your organization's loan product identifier."
        >
          <Input />
        </Form.Item>
        <Form.Item
          label="Requested amount (INR)"
          name="amount"
          rules={[
            {
              required: true,
              pattern: /^\d+(\.\d{1,2})?$/,
              message: "Enter rupees with at most two decimal places",
            },
          ]}
        >
          <Input inputMode="decimal" />
        </Form.Item>
        <Form.Item
          label="Term (months)"
          name="termMonths"
          rules={[{ required: true }]}
        >
          <InputNumber min={1} max={600} precision={0} />
        </Form.Item>
        <Form.Item
          label="Loan purpose"
          name="purpose"
          rules={[{ required: true, max: 2000 }]}
        >
          <Input.TextArea />
        </Form.Item>
        <Button type="primary" htmlType="submit" loading={create.isPending}>
          Create loan application
        </Button>
      </Form>
    </>
  );
};
