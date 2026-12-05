import { useRef, useState } from "react";
import {
  Alert,
  Button,
  Col,
  Row,
  Select,
  Space,
  Spin,
  Tag,
  Typography,
} from "antd";

import { useStatementSource } from "@src/services/statement-document.service";
import {
  useExtractStatement,
  useStatementExtractions,
  useStatementVerifications,
} from "@src/services/statement-extraction.service";
import { StatementImage } from "./StatementImage";
import { StatementReviewForm } from "./StatementReviewForm";

export const StatementReview = ({
  caseId,
  documentId,
  readOnly = false,
}: {
  caseId: string;
  documentId: string;
  readOnly?: boolean;
}) => {
  const source = useStatementSource(caseId, documentId);
  const extractions = useStatementExtractions(caseId, documentId);
  const verifications = useStatementVerifications(caseId, documentId);
  const mutation = useExtractStatement();
  const key = useRef<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [regions, setRegions] = useState<number[]>([]);
  const latest = extractions.data?.[0];
  const successful =
    extractions.data?.filter(
      (row) => row.status === "succeeded" && row.result,
    ) ?? [];
  const verification = verifications.data?.[0];
  const active =
    successful.find(
      (row) => row.id === (verification?.extractionId ?? selected),
    ) ?? successful[0];
  const start = async () => {
    if (active) setSelected(active.id);
    if (latest?.status === "failed") key.current = null;
    key.current ??= crypto.randomUUID();
    try {
      await mutation.mutateAsync({
        caseId,
        documentId,
        requestKey: key.current,
      });
      key.current = null;
    } catch {
      return;
    }
  };
  const running = extractions.data?.some((row) => row.status === "running");
  return (
    <Space direction="vertical" style={{ width: "100%" }}>
      <Typography.Title level={4}>
        Statement extraction and review
      </Typography.Title>
      <Button
        onClick={() => void start()}
        disabled={
          readOnly ||
          Boolean(verification) ||
          !extractions.isSuccess ||
          Boolean(running)
        }
        loading={mutation.isPending}
      >
        {latest?.status === "failed"
          ? "Retry extraction"
          : "Extract statement locally"}
      </Button>
      {running && (
        <Alert
          type="info"
          showIcon
          message="Local OCR is running"
          description="The original is preserved. Extracted values will need your verification."
        />
      )}
      {mutation.isError && (
        <Alert
          type="error"
          message="Extraction could not be started"
          description="Check the local OCR runtime and connection, then retry."
        />
      )}
      {latest?.status === "failed" && (
        <Alert
          type="error"
          message="Statement extraction failed"
          description="Retry the saved source, or upload a clearer synthetic statement. Earlier successful extraction remains available."
        />
      )}
      {extractions.isError && (
        <Alert
          type="error"
          message="Extraction history unavailable"
          action={
            <Button onClick={() => void extractions.refetch()}>
              Try again
            </Button>
          }
        />
      )}
      {verifications.isError && (
        <Alert
          type="warning"
          message="Verification service unavailable"
          description="You can inspect and edit extracted values. Verification remains disabled until the service is available."
          action={
            <Button onClick={() => void verifications.refetch()}>
              Try again
            </Button>
          }
        />
      )}
      {successful.length > 1 && (
        <Select
          aria-label="Extraction attempt"
          disabled={Boolean(verification)}
          value={active?.id}
          style={{ width: "100%" }}
          onChange={(value) => {
            setSelected(value);
            setRegions([]);
          }}
          options={successful.map((row) => ({
            value: row.id,
            label: `Extraction ${new Date(row.createdAt).toLocaleString()}`,
          }))}
        />
      )}
      {active?.result?.warnings.map((warning) => (
        <Alert key={warning} type="warning" message={warning} />
      ))}
      <Row gutter={[24, 24]}>
        <Col xs={24} lg={12}>
          <div
            style={{
              position: "sticky",
              top: 0,
              maxHeight: "75vh",
              overflow: "auto",
            }}
          >
            <Typography.Title level={5}>
              Original statement · page 1
            </Typography.Title>
            {source.isPending ? (
              <Spin />
            ) : source.isError ? (
              <Alert
                type="error"
                message="Original statement could not be loaded"
                action={
                  <Button onClick={() => void source.refetch()}>
                    Try again
                  </Button>
                }
              />
            ) : (
              source.data && (
                <StatementImage
                  blob={source.data}
                  regions={active?.result?.regions}
                  selected={regions}
                />
              )
            )}
          </div>
        </Col>
        <Col xs={24} lg={12}>
          {active ? (
            <>
              <Tag>
                OCR extraction · {active.result?.engine}{" "}
                {active.result?.version}
              </Tag>
              <StatementReviewForm
                key={`${active.id}:${verification?.id ?? "draft"}`}
                caseId={caseId}
                documentId={documentId}
                extraction={active}
                ready={!readOnly && verifications.isSuccess && source.isSuccess}
                verification={verification}
                onSource={setRegions}
              />
            </>
          ) : (
            <Typography.Paragraph type="secondary">
              Run local OCR to extract values for review. Uploading alone does
              not verify this statement.
            </Typography.Paragraph>
          )}
        </Col>
      </Row>
    </Space>
  );
};
