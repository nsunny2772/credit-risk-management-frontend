import { useState } from "react";
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Drawer,
  Empty,
  Space,
  Tag,
  Typography,
} from "antd";

import type { Policy } from "@src/models/borrower.model";
import { usePolicies } from "@src/services/borrower.service";
import { formatDate } from "@src/shared/utils/format";

export const Policies = () => {
  const query = usePolicies();
  const [selected, setSelected] = useState<Policy | null>(null);

  return (
    <section>
      <Typography.Text type="secondary">REFERENCE LIBRARY</Typography.Text>
      <Typography.Title level={1}>Policy sources</Typography.Title>
      <Typography.Paragraph type="secondary">
        Trace the source, version and scope behind each check.
      </Typography.Paragraph>
      <Alert
        type="info"
        showIcon
        message="Source verification is separate from rule approval"
        description="The RBI source is selected for the demo assessment date. Axis-specific checks remain Not configured until an approved source is available."
        style={{ marginBottom: 24 }}
      />
      {query.isError ? (
        <Alert
          type="error"
          message="Unable to load policy sources"
          action={
            <Button onClick={() => void query.refetch()}>Try again</Button>
          }
        />
      ) : (
        <Space direction="vertical" size="large" style={{ width: "100%" }}>
          {query.isPending ? (
            <Card loading />
          ) : query.data.length === 0 ? (
            <Empty description="No policy sources have been loaded" />
          ) : (
            query.data.map((policy) => (
              <Card
                key={policy.id}
                title={policy.issuer}
                extra={
                  <Tag
                    color={
                      policy.configurationStatus === "source_verified"
                        ? "blue"
                        : "default"
                    }
                  >
                    {policy.configurationStatus === "source_verified"
                      ? "Source verified · Rule pending"
                      : "Not configured"}
                  </Tag>
                }
              >
                <Typography.Title level={4}>{policy.title}</Typography.Title>
                <Typography.Paragraph type="secondary">
                  {policy.version}
                </Typography.Paragraph>
                <Typography.Paragraph>{policy.clauseRef}</Typography.Paragraph>
                <Button onClick={() => setSelected(policy)}>
                  View source clause
                </Button>
              </Card>
            ))
          )}
        </Space>
      )}
      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Policy source and scope"
        width={640}
      >
        {selected && (
          <>
            <Typography.Title level={4}>{selected.title}</Typography.Title>
            <Typography.Paragraph type="secondary">
              {selected.version}
            </Typography.Paragraph>
            <Typography.Title level={5}>{selected.clauseRef}</Typography.Title>
            <Card style={{ marginBottom: 20 }}>
              <Typography.Paragraph style={{ marginBottom: 0 }}>
                {selected.passage}
              </Typography.Paragraph>
            </Card>
            <Typography.Paragraph>{selected.scope}</Typography.Paragraph>
            <Descriptions
              column={1}
              items={[
                { key: "version", label: "Version ID", children: selected.id },
                {
                  key: "effective",
                  label: "Version effective from",
                  children: selected.effectiveFrom
                    ? formatDate(selected.effectiveFrom)
                    : "Not established",
                },
                {
                  key: "assessment",
                  label: "Selected assessment date",
                  children: selected.assessmentDate
                    ? formatDate(selected.assessmentDate)
                    : "Not established",
                },
                {
                  key: "retrieved",
                  label: "Retrieved",
                  children: formatDate(selected.retrievedOn),
                },
                {
                  key: "checksum",
                  label: "Passage SHA-256",
                  children: (
                    <Typography.Text style={{ overflowWrap: "anywhere" }}>
                      {selected.contentSha256}
                    </Typography.Text>
                  ),
                },
              ]}
            />
            <Typography.Link
              href={selected.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open original source ↗
            </Typography.Link>
          </>
        )}
      </Drawer>
    </section>
  );
};
