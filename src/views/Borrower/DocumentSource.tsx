import { useState } from "react";
import { Alert, Button, Drawer, Spin, Typography } from "antd";

import { useStatementSource } from "@src/services/statement-document.service";
import { StatementImage } from "./StatementImage";

export const DocumentSource = ({
  caseId,
  documentId,
  row,
}: {
  caseId: string;
  documentId: string;
  row: string | undefined;
}) => {
  const [open, setOpen] = useState(false);
  const source = useStatementSource(caseId, open ? documentId : null);
  return (
    <>
      <Button type="link" onClick={() => setOpen(true)}>
        View original statement page 1
      </Button>
      <Drawer
        title="Preserved statement source"
        width={900}
        open={open}
        onClose={() => setOpen(false)}
      >
        <Typography.Paragraph>
          Original uploaded page
          {row ? ` · verified transaction row ${row}` : ""}. The supporting
          record retains its own assessment evidence and verification time.
        </Typography.Paragraph>
        {source.isPending ? (
          <Spin />
        ) : source.isError ? (
          <Alert
            type="error"
            message="Original statement could not be loaded"
            action={
              <Button onClick={() => void source.refetch()}>Try again</Button>
            }
          />
        ) : (
          source.data && <StatementImage blob={source.data} />
        )}
      </Drawer>
    </>
  );
};
