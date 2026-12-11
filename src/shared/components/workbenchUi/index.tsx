import { Alert, Button, Skeleton, Tag, Typography } from "antd";

import { workbenchError } from "@src/services/credit-workbench.service";
import type {
  StatusProps,
  PageHeadingProps,
  RequestStateProps,
} from "@src/types/workbench-ui.types";

export const PageHeading = ({
  eyebrow = "WORKBENCH",
  title,
  description,
  action,
}: PageHeadingProps) => (
  <div className="cw-page-heading">
    <div>
      <span className="cw-eyebrow">{eyebrow}</span>
      <Typography.Title level={2}>{title}</Typography.Title>
      <Typography.Paragraph type="secondary">
        {description}
      </Typography.Paragraph>
    </div>
    {action}
  </div>
);
export const Status = ({ value }: StatusProps) => (
  <Tag
    color={
      [
        "completed",
        "ready",
        "approved",
        "UPLOADED",
        "PARSED",
        "active",
      ].includes(value)
        ? "green"
        : ["failed", "rejected", "partial_failure"].includes(value)
          ? "red"
          : ["running", "PROCESSING", "submitted"].includes(value)
            ? "blue"
            : "default"
    }
  >
    {value.replaceAll("_", " ")}
  </Tag>
);
export const RequestState = ({ loading, error, retry }: RequestStateProps) =>
  error ? (
    <Alert
      type="error"
      showIcon
      message="Unable to load this information"
      description={workbenchError(error)}
      action={<Button onClick={retry}>Retry</Button>}
    />
  ) : loading ? (
    <Skeleton active />
  ) : null;
