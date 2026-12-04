import { useEffect, useRef, useState } from "react";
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
  useStatementSource,
  useUploadStatement,
} from "@src/services/statement-document.service";
import { formatDate } from "@src/shared/utils/format";

export const StatementImage = ({ blob }: { blob: Blob }) => {
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(blob);
    if (image.current) image.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return (
    <img
      ref={image}
      alt="Original statement page 1"
      style={{ width: "100%", maxWidth: 850, height: "auto" }}
    />
  );
};

export const StatementUpload = ({
  caseId,
  requestId,
}: {
  caseId: string;
  requestId: string;
}) => {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<{
    file: File;
    requestKey: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [documentId, setDocumentId] = useState<string | null>(null);
  const documents = useStatementDocuments(caseId, requestId, open);
  const source = useStatementSource(caseId, open ? documentId : null);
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
      <Button onClick={() => setOpen(true)}>Upload or view statement</Button>
      <Drawer
        title="Statement source"
        width={900}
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
              message="Original statement saved; verification is pending"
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
                      View source uploaded {formatDate(item.createdAt)}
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
          {documentId && (
            <>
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
                  <StatementImage key={documentId} blob={source.data} />
                )
              )}
            </>
          )}
        </Space>
      </Drawer>
    </>
  );
};
