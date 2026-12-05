import { useRef, useState } from "react";
import {
  Alert,
  Button,
  Divider,
  Drawer,
  Empty,
  List,
  Space,
  Spin,
  Typography,
} from "antd";

import {
  useStatementDocuments,
  useUploadStatement,
} from "@src/services/statement-document.service";
import { StatementImage } from "./StatementImage";
import { StatementReview } from "./StatementReview";
import { formatDateTime } from "@src/shared/utils/format";

export const StatementUpload = ({
  caseId,
  requestId,
  readOnly = false,
}: {
  caseId: string;
  requestId: string;
  readOnly?: boolean;
}) => {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<{
    file: File;
    requestKey: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [documentId, setDocumentId] = useState<string | null>(null);
  const documents = useStatementDocuments(caseId, requestId, open);
  const upload = useUploadStatement();
  const input = useRef<HTMLInputElement>(null);
  const choose = (file: File | undefined) => {
    setSelected(null);
    upload.reset();
    if (!file) {
      setError(null);
      return;
    }
    if (file.type !== "image/png" || !file.size || file.size > 3145728) {
      setError("Choose one PNG statement image up to 3 MB.");
      return;
    }
    setError(null);
    setDocumentId(null);
    setSelected({ file, requestKey: crypto.randomUUID() });
  };
  const save = async () => {
    if (!selected) return;
    try {
      const document = await upload.mutateAsync({
        caseId,
        requestId,
        ...selected,
      });
      setDocumentId(document.id);
      setSelected(null);
      if (input.current) input.current.value = "";
    } catch {
      return;
    }
  };
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        {readOnly ? "View verified statement" : "Upload or view statement"}
      </Button>
      <Drawer
        title="Statement source"
        width={1300}
        open={open}
        onClose={() => setOpen(false)}
      >
        <Space direction="vertical" size="middle" style={{ width: "100%" }}>
          <Alert
            type="info"
            showIcon
            message="Synthetic statement only"
            description="Upload one PNG page, up to 3 MB and 2500 × 3500 pixels. Uploading preserves the original for review; it does not verify its values or change the overdue result."
          />
          {!readOnly && (
            <label>
              Choose synthetic statement PNG{" "}
              <input
                ref={input}
                type="file"
                accept="image/png"
                disabled={upload.isPending}
                onChange={(event) => choose(event.target.files?.[0])}
              />
            </label>
          )}
          {error && <Alert type="error" message={error} />}
          {upload.isError && (
            <Alert
              type="error"
              message="Statement upload failed"
              description="Check the image and connection, then retry. The same upload reference is retained."
            />
          )}
          {selected && (
            <>
              <Typography.Text>{selected.file.name}</Typography.Text>
              <Button
                type="primary"
                loading={upload.isPending}
                onClick={() => void save()}
              >
                Upload for verification
              </Button>
              <StatementImage blob={selected.file} />
            </>
          )}
          {upload.isSuccess && !selected && (
            <Alert
              type="success"
              message={
                readOnly
                  ? "Original statement preserved"
                  : "Original statement saved; verification is pending"
              }
            />
          )}
          <Divider>Saved source documents</Divider>
          {documents.isPending ? (
            <Spin />
          ) : documents.isError ? (
            <Alert
              type="error"
              message="Saved documents could not be loaded"
              action={
                <Button onClick={() => void documents.refetch()}>
                  Try again
                </Button>
              }
            />
          ) : (
            <List
              dataSource={documents.data}
              locale={{
                emptyText: <Empty description="No statement uploaded yet" />,
              }}
              renderItem={(item) => (
                <List.Item>
                  <Space direction="vertical">
                    <Button
                      type="link"
                      onClick={() => {
                        setSelected(null);
                        setDocumentId(item.id);
                      }}
                    >
                      View source uploaded {formatDateTime(item.createdAt)}
                    </Button>
                    <Typography.Text type="secondary">
                      {item.width} × {item.height} pixels · SHA-256{" "}
                      {item.sha256.slice(0, 12)}…
                    </Typography.Text>
                  </Space>
                </List.Item>
              )}
            />
          )}
          {documentId && open && (
            <StatementReview
              key={documentId}
              caseId={caseId}
              documentId={documentId}
              readOnly={readOnly}
            />
          )}
        </Space>
      </Drawer>
    </>
  );
};
