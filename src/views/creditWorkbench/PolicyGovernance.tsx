import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Col,
  Descriptions,
  Form,
  Input,
  Row,
  Select,
  Space,
  Typography,
} from "antd";

import api, {
  workbenchError,
  workbenchPreview,
} from "@src/services/credit-workbench.service";
import { Status } from "@src/shared/components/workbenchUi";
import { openWorkbenchDownload } from "@src/shared/utils/workbench-download";
import type {
  PolicyApprovalValues,
  PolicyGovernanceProps,
} from "@src/types/workbench-ui.types";

const PolicyGovernance = ({ documents }: PolicyGovernanceProps) => {
  const [selectedId, setSelectedId] = useState<string>();
  const [form] = Form.useForm<PolicyApprovalValues>();
  const cache = useQueryClient();
  const policy = documents.find(
    (document) =>
      (document.policyVersionId ?? document.id) ===
      (selectedId ?? documents[0]?.policyVersionId),
  );
  const action = Form.useWatch("action", form) ?? "approve";
  const transition = useMutation({
    mutationFn: api.transitionPolicy,
    onSuccess: async () => {
      form.resetFields();
      await cache.invalidateQueries({ queryKey: ["cw", "policies"] });
    },
  });
  const download = useMutation({
    mutationFn: api.documentDownload,
    onSuccess: openWorkbenchDownload,
  });
  const outcome =
    transition.data?.id === policy?.policyVersionId
      ? transition.data
      : undefined;
  const submit = (values: PolicyApprovalValues) => {
    if (!policy) return;
    const common = {
      policyVersionId: policy.policyVersionId ?? policy.id,
      action: values.action,
      reason: values.reason,
    };
    transition.mutate(
      values.action === "approve"
        ? {
            ...common,
            effectiveFrom: values.effectiveFrom,
            effectiveTo: values.effectiveTo || null,
          }
        : common,
    );
  };
  return (
    <Card title="Policy approval & version governance">
      <Typography.Paragraph type="secondary">
        Review the original policy, confirm its effective dates and record
        approval or retirement. Policy approval and executable-rule activation
        are separate decisions.
      </Typography.Paragraph>
      <Row gutter={[24, 24]}>
        <Col xs={24} lg={11}>
          <Select
            aria-label="Policy version for governance"
            style={{ width: "100%" }}
            placeholder="Select a policy version"
            disabled={transition.isPending}
            value={policy?.policyVersionId ?? policy?.id}
            options={documents.map((document) => ({
              value: document.policyVersionId ?? document.id,
              label: `${document.title} · ${document.policyVersion}`,
            }))}
            onChange={(value) => {
              setSelectedId(value);
              form.resetFields();
              transition.reset();
            }}
          />
          {policy && (
            <>
              <Descriptions
                className="cw-section"
                column={1}
                items={[
                  {
                    key: "version",
                    label: "Source version",
                    children: policy.policyVersion,
                  },
                  {
                    key: "product",
                    label: "Loan product",
                    children: policy.productCode,
                  },
                  {
                    key: "processing",
                    label: "Document processing",
                    children: <Status value={policy.processingStatus} />,
                  },
                  {
                    key: "approval",
                    label: "Latest loaded outcome",
                    children: outcome ? (
                      <Status value={outcome.status} />
                    ) : (
                      "No approval outcome loaded"
                    ),
                  },
                ]}
              />
              <Button
                loading={download.isPending}
                disabled={workbenchPreview}
                onClick={() => download.mutate({ id: policy.id })}
              >
                Open original policy PDF
              </Button>
            </>
          )}
          <Alert
            className="cw-section"
            type="info"
            showIcon
            message="Document upload does not mean policy approval"
            description="The current policy list does not expose saved approval status. An outcome is shown here only after a successful action in this session; unknown status is never treated as approved."
          />
          {outcome && (
            <Alert
              className="cw-section"
              type="success"
              message={`Policy ${outcome.status}`}
              description={
                outcome.approvedAt
                  ? `Recorded ${new Date(outcome.approvedAt).toLocaleString()} · ${outcome.approvedBy ?? ""}`
                  : "The policy version update was saved."
              }
            />
          )}
          {download.isError && (
            <Alert type="error" message={workbenchError(download.error)} />
          )}
        </Col>
        <Col xs={24} lg={13}>
          <Form
            form={form}
            layout="vertical"
            initialValues={{ action: "approve", confirm: false }}
            disabled={!policy || transition.isPending}
            onFinish={submit}
            onValuesChange={() => transition.reset()}
          >
            <Form.Item
              name="action"
              label="Policy action"
              rules={[{ required: true }]}
            >
              <Select
                options={[
                  { value: "approve", label: "Approve source version" },
                  { value: "retire", label: "Retire approved version" },
                ]}
              />
            </Form.Item>
            {action === "approve" && (
              <Space wrap align="start">
                <Form.Item
                  name="effectiveFrom"
                  label="Effective from"
                  rules={[{ required: true }]}
                >
                  <Input type="date" />
                </Form.Item>
                <Form.Item
                  name="effectiveTo"
                  label="Effective until (optional)"
                  dependencies={["effectiveFrom"]}
                  rules={[
                    ({ getFieldValue }) => ({
                      validator: async (_rule, value: string | undefined) => {
                        if (
                          value &&
                          getFieldValue("effectiveFrom") &&
                          value < getFieldValue("effectiveFrom")
                        )
                          throw new Error(
                            "End date must not precede the start date",
                          );
                      },
                    }),
                  ]}
                >
                  <Input type="date" />
                </Form.Item>
              </Space>
            )}
            <Form.Item
              name="reason"
              label="Review reason"
              rules={[{ required: true, min: 10, max: 1000 }]}
            >
              <Input.TextArea
                rows={4}
                placeholder="Record the source checks and reason for this action."
              />
            </Form.Item>
            <Form.Item
              name="confirm"
              valuePropName="checked"
              rules={[
                {
                  validator: async (_rule, value: boolean) => {
                    if (!value)
                      throw new Error(
                        "Confirm your source review before submitting",
                      );
                  },
                },
              ]}
            >
              <Checkbox>
                I reviewed the source version and confirm this policy action.
              </Checkbox>
            </Form.Item>
            {transition.isError && (
              <Alert type="error" message={workbenchError(transition.error)} />
            )}
            <Button
              type="primary"
              htmlType="submit"
              disabled={workbenchPreview || !policy}
              loading={transition.isPending}
            >
              {action === "retire"
                ? "Record retirement"
                : "Record policy approval"}
            </Button>
          </Form>
        </Col>
      </Row>
    </Card>
  );
};
export default PolicyGovernance;
