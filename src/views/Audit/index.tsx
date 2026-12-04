import { Typography } from "antd";

import { ActivityLog } from "./ActivityLog";

export const Audit = () => (
  <section>
    <Typography.Text type="secondary">RECORDED HISTORY</Typography.Text>
    <Typography.Title level={1}>Audit log</Typography.Title>
    <Typography.Paragraph type="secondary">
      Review saved assessments, evidence actions and the agent state recorded at
      each event.
    </Typography.Paragraph>
    <ActivityLog />
  </section>
);
