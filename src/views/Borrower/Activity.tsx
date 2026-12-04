import type { BorrowerWorkspace } from "@src/models/borrower.model";
import { ActivityLog } from "@src/views/Audit/ActivityLog";

export const Activity = ({ data }: { data: BorrowerWorkspace }) => (
  <ActivityLog caseId={data.reviewCase.id} />
);
