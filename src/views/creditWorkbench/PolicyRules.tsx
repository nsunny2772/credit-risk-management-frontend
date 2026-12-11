import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Col,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Row,
  Select,
  Space,
  Table,
  Typography,
} from "antd";

import api, {
  workbenchError,
  workbenchPreview,
} from "@src/services/credit-workbench.service";
import {
  RULE_METRICS,
  RULE_OPERATORS,
} from "@src/constants/policy-rules-ui.constants";
import { RequestState, Status } from "@src/shared/components/workbenchUi";
import type {
  PolicyGovernanceProps,
  RuleDraftValues,
  RuleSearchValues,
  RuleTransitionValues,
} from "@src/types/workbench-ui.types";
import type {
  PolicyPassage,
  RuleDefinition,
  RuleSet,
} from "@src/types/credit-workbench.types";

const PolicyRules = ({ documents }: PolicyGovernanceProps) => {
  const cache = useQueryClient();
  const [policyId, setPolicyId] = useState<string>();
  const [sources, setSources] = useState<PolicyPassage[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [selected, setSelected] = useState<RuleSet>();
  const [requestKey, setRequestKey] = useState(() => crypto.randomUUID());
  const [form] = Form.useForm<RuleDraftValues>();
  const [searchForm] = Form.useForm<RuleSearchValues>();
  const [transitionForm] = Form.useForm<RuleTransitionValues>();
  const policy = documents.find(
    (document) =>
      (document.policyVersionId ?? document.id) ===
      (policyId ?? documents[0]?.policyVersionId),
  );
  const versionId = policy?.policyVersionId ?? policy?.id;
  const rules = useQuery({
    queryKey: ["cw", "rule-sets", versionId],
    queryFn: () => {
      if (!versionId) throw new Error("Select a policy");
      return api.ruleSets({ policyVersionId: versionId });
    },
    enabled: !workbenchPreview && Boolean(versionId),
  });
  const create = useMutation({
    mutationFn: api.createRuleSet,
    onSuccess: async () => {
      await cache.invalidateQueries({
        queryKey: ["cw", "rule-sets", versionId],
      });
      setShowCreate(false);
      setRequestKey(crypto.randomUUID());
      form.resetFields();
    },
  });
  const search = useMutation({
    mutationFn: (values: RuleSearchValues) => {
      if (!versionId || !policy?.productCode)
        throw new Error("Select a policy with a loan product");
      return api.retrieve({
        ...values,
        policyVersionId: versionId,
        productCode: policy.productCode,
      });
    },
    onSuccess: (result) => {
      setSources((previous) => [
        ...previous,
        ...result.passages.filter(
          (passage) =>
            !previous.some((source) => source.chunkId === passage.chunkId),
        ),
      ]);
    },
  });
  const transition = useMutation({
    mutationFn: api.transitionRuleSet,
    onSuccess: async () => {
      await cache.invalidateQueries({
        queryKey: ["cw", "rule-sets", versionId],
      });
      setSelected(undefined);
      transitionForm.resetFields();
    },
  });
  const submit = (values: RuleDraftValues) => {
    if (!versionId) return;
    if (!values.rules?.length || values.rules.length > 50) {
      form.setFields([
        { name: "version", errors: ["Add between one and fifty rules"] },
      ]);
      return;
    }
    const total = values.rules.reduce((sum, rule) => sum + rule.points, 0);
    if (!Number.isInteger(total) || total <= 0 || total > 10000) {
      form.setFields([
        {
          name: "version",
          errors: ["Total possible points must be between 1 and 10,000"],
        },
      ]);
      return;
    }
    const definition: RuleDefinition = {
      version: values.version,
      methodology: "sum_passed_points",
      rules: [],
    };
    for (const row of values.rules) {
      const source = sources.find((source) => source.chunkId === row.sourceId);
      const quote = row.quote?.trim();
      if (!source || !quote || !source.text.includes(quote)) {
        form.setFields([
          {
            name: "version",
            errors: [
              "Each rule needs an exact quote from its selected source passage",
            ],
          },
        ]);
        return;
      }
      if (row.metric === "net_cash_flow" && row.threshold.includes(".")) {
        form.setFields([
          {
            name: "version",
            errors: ["Net cash-flow thresholds must be integer paise"],
          },
        ]);
        return;
      }
      definition.rules.push({
        id: row.id,
        metric: row.metric,
        operator: row.operator,
        threshold: row.threshold,
        unit: row.metric === "net_cash_flow" ? "paise" : "ratio",
        points: row.points,
        mandatory: Boolean(row.mandatory),
        source: { chunkId: source.chunkId, quote },
      });
    }
    create.mutate({ policyVersionId: versionId, requestKey, definition });
  };
  return (
    <Card title="Executable rules & scoring versions">
      <Typography.Paragraph type="secondary">
        Create candidate rules from approved source passages. A candidate does
        not execute until it has been reviewed and activated. Thresholds and
        weights must come from your approved methodology.
      </Typography.Paragraph>
      <div className="cw-toolbar">
        <Select
          aria-label="Policy version for executable rules"
          style={{ minWidth: 280, maxWidth: "100%" }}
          value={versionId}
          placeholder="Select a policy version"
          options={documents.map((document) => ({
            value: document.policyVersionId ?? document.id,
            label: `${document.title} · ${document.policyVersion}`,
          }))}
          onChange={(value) => {
            setPolicyId(value);
            setSources([]);
            form.resetFields();
            searchForm.resetFields();
            search.reset();
            create.reset();
            setRequestKey(crypto.randomUUID());
          }}
        />
        <Button
          type="primary"
          disabled={!policy}
          onClick={() => setShowCreate(true)}
        >
          + Candidate rule set
        </Button>
      </div>
      <RequestState
        loading={rules.isFetching}
        error={rules.error}
        retry={() => void rules.refetch()}
      />
      <Table
        rowKey="id"
        dataSource={rules.data ?? []}
        pagination={false}
        locale={{
          emptyText: (
            <Empty description="No rule sets loaded for this policy version" />
          ),
        }}
        columns={[
          { title: "Version", dataIndex: "version" },
          {
            title: "Status",
            render: (_, row) => <Status value={row.status} />,
          },
          { title: "Rules", render: (_, row) => row.definition.rules.length },
          {
            title: "",
            render: (_, row) =>
              ["candidate", "reviewed"].includes(row.status) ? (
                <Button
                  disabled={workbenchPreview}
                  onClick={() => {
                    setSelected(row);
                    transition.reset();
                    transitionForm.resetFields();
                  }}
                >
                  {row.status === "candidate"
                    ? "Review candidate"
                    : "Activate reviewed set"}
                </Button>
              ) : null,
          },
        ]}
        expandable={{
          expandedRowRender: (record) => (
            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={record.definition.rules}
              columns={[
                { title: "Metric", dataIndex: "metric" },
                {
                  title: "Criterion",
                  render: (_, row) =>
                    `${row.operator} ${row.threshold} ${row.unit}`,
                },
                { title: "Points", dataIndex: "points" },
                {
                  title: "Required",
                  render: (_, row) => (row.mandatory ? "Yes" : "No"),
                },
                {
                  title: "Source quote",
                  render: (_, row) => (
                    <div className="cw-source">{row.source.quote}</div>
                  ),
                },
              ]}
            />
          ),
        }}
      />
      <Modal
        title="Create a candidate rule set"
        width={1000}
        open={showCreate}
        onCancel={() => {
          if (!create.isPending) setShowCreate(false);
        }}
        footer={null}
        destroyOnHidden
      >
        <Alert
          type="info"
          showIcon
          message="Candidate only — human review and activation remain separate"
          description="The supported method sums points for passed rules. No default lending threshold, weight or eligibility cutoff is supplied."
        />
        <Card
          size="small"
          className="cw-section"
          title="Find supporting policy passages"
        >
          <Form
            form={searchForm}
            layout="vertical"
            onFinish={(values: RuleSearchValues) => search.mutate(values)}
          >
            <Row gutter={16}>
              <Col xs={24} md={16}>
                <Form.Item
                  name="query"
                  label="Search the selected policy"
                  rules={[{ required: true, max: 2000 }]}
                >
                  <Input placeholder="Find the clause supporting this criterion" />
                </Form.Item>
              </Col>
              <Col xs={24} md={8}>
                <Form.Item
                  name="assessmentDate"
                  label="Policy as of"
                  rules={[{ required: true }]}
                >
                  <Input type="date" />
                </Form.Item>
              </Col>
            </Row>
            <Button
              htmlType="submit"
              disabled={workbenchPreview}
              loading={search.isPending}
            >
              Find sources
            </Button>
          </Form>
          {search.isError && (
            <Alert type="error" message={workbenchError(search.error)} />
          )}
          {search.data && (
            <div className="cw-section">
              {search.data.passages.length ? (
                search.data.passages.map((source) => (
                  <details key={source.chunkId}>
                    <summary>
                      Pages {source.pageStart}–{source.pageEnd} ·{" "}
                      {source.clauseReference ??
                        source.sectionPath.join(" / ") ??
                        "Policy passage"}
                    </summary>
                    <div className="cw-source">{source.text}</div>
                  </details>
                ))
              ) : (
                <Empty description="No supporting passages were returned" />
              )}
            </div>
          )}
        </Card>
        <Form
          form={form}
          layout="vertical"
          className="cw-section"
          disabled={create.isPending}
          initialValues={{
            rules: [{ id: crypto.randomUUID(), points: 0, mandatory: false }],
          }}
          onValuesChange={() => {
            setRequestKey(crypto.randomUUID());
            create.reset();
          }}
          onFinish={submit}
        >
          <Form.Item
            name="version"
            label="Rule-set version"
            rules={[{ required: true, max: 100 }]}
          >
            <Input placeholder="An explicit new version" />
          </Form.Item>
          <p className="cw-muted">
            Score method: sum of points for passed rules. Ratios are entered as
            ratios; cash-flow thresholds are integer paise.
          </p>
          <Form.List name="rules">
            {(fields, { add, remove }) => (
              <>
                <Space
                  direction="vertical"
                  size="large"
                  style={{ width: "100%" }}
                >
                  {fields.map((field) => (
                    <Card
                      size="small"
                      key={field.key}
                      title={`Rule ${field.name + 1}`}
                      extra={
                        <Button
                          type="text"
                          disabled={create.isPending}
                          onClick={() => remove(field.name)}
                        >
                          Remove
                        </Button>
                      }
                    >
                      <Form.Item name={[field.name, "id"]} hidden>
                        <Input />
                      </Form.Item>
                      <Row gutter={16}>
                        <Col xs={24} md={12}>
                          <Form.Item
                            name={[field.name, "metric"]}
                            label="Metric and unit"
                            rules={[{ required: true }]}
                          >
                            <Select options={RULE_METRICS} />
                          </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                          <Form.Item
                            name={[field.name, "operator"]}
                            label="Comparison"
                            rules={[{ required: true }]}
                          >
                            <Select options={RULE_OPERATORS} />
                          </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                          <Form.Item
                            name={[field.name, "threshold"]}
                            label="Approved threshold"
                            rules={[
                              {
                                required: true,
                                pattern: /^-?(0|[1-9]\d{0,16})(?:\.\d{1,6})?$/,
                                message:
                                  "Use an exact number with at most six decimal places",
                              },
                            ]}
                          >
                            <Input inputMode="decimal" />
                          </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                          <Form.Item
                            name={[field.name, "points"]}
                            label="Points when criterion passes"
                            rules={[{ required: true }]}
                          >
                            <InputNumber min={0} max={1000} precision={0} />
                          </Form.Item>
                        </Col>
                      </Row>
                      <Form.Item
                        name={[field.name, "mandatory"]}
                        valuePropName="checked"
                      >
                        <Checkbox>
                          Required criterion under the approved methodology
                        </Checkbox>
                      </Form.Item>
                      <Form.Item
                        name={[field.name, "sourceId"]}
                        label="Supporting source passage"
                        rules={[{ required: true }]}
                      >
                        <Select
                          placeholder="Search policy sources above first"
                          options={sources.map((source) => ({
                            value: source.chunkId,
                            label: `Pages ${source.pageStart}–${source.pageEnd} · ${source.clauseReference ?? source.sectionPath.join(" / ")}`,
                          }))}
                        />
                      </Form.Item>
                      <Form.Item
                        name={[field.name, "quote"]}
                        label="Exact supporting quote"
                        rules={[{ required: true, max: 4000 }]}
                      >
                        <Input.TextArea
                          rows={3}
                          showCount
                          maxLength={4000}
                          placeholder="Copy the exact relevant wording from the selected passage"
                        />
                      </Form.Item>
                    </Card>
                  ))}
                </Space>
                <Button
                  className="cw-section"
                  disabled={fields.length >= 50 || create.isPending}
                  onClick={() =>
                    add({
                      id: crypto.randomUUID(),
                      points: 0,
                      mandatory: false,
                    })
                  }
                >
                  + Add rule
                </Button>
              </>
            )}
          </Form.List>
          {create.isError && (
            <Alert type="error" message={workbenchError(create.error)} />
          )}
          <Button
            className="cw-section"
            type="primary"
            htmlType="submit"
            disabled={workbenchPreview}
            loading={create.isPending}
          >
            Save candidate for review
          </Button>
        </Form>
      </Modal>
      <Modal
        title={
          selected?.status === "candidate"
            ? "Review candidate rule set"
            : "Activate reviewed rule set"
        }
        open={Boolean(selected)}
        onCancel={() => {
          if (!transition.isPending) setSelected(undefined);
        }}
        footer={null}
      >
        <p>
          Version {selected?.version}. Activation retires the previously active
          rule set for this policy version; saved historical evaluations remain
          unchanged.
        </p>
        <Form
          form={transitionForm}
          layout="vertical"
          disabled={transition.isPending}
          onFinish={(values: RuleTransitionValues) => {
            if (selected && versionId)
              transition.mutate({
                policyVersionId: versionId,
                ruleSetId: selected.id,
                action: selected.status === "candidate" ? "review" : "activate",
                reason: values.reason,
              });
          }}
        >
          <Form.Item
            name="reason"
            label="Review / activation reason"
            rules={[{ required: true, min: 10, max: 1000 }]}
          >
            <Input.TextArea rows={4} />
          </Form.Item>
          <Form.Item
            name="confirm"
            valuePropName="checked"
            rules={[
              {
                validator: async (_rule, value: boolean) => {
                  if (!value)
                    throw new Error(
                      "Confirm the reviewed criteria and source evidence",
                    );
                },
              },
            ]}
          >
            <Checkbox>
              I reviewed the thresholds, weights, units and exact policy
              sources.
            </Checkbox>
          </Form.Item>
          {transition.isError && (
            <Alert type="error" message={workbenchError(transition.error)} />
          )}
          <Button
            type="primary"
            htmlType="submit"
            disabled={workbenchPreview}
            loading={transition.isPending}
          >
            Record {selected?.status === "candidate" ? "review" : "activation"}
          </Button>
        </Form>
      </Modal>
    </Card>
  );
};
export default PolicyRules;
