import {
  AgentFindingsCard,
  type AgentFindingsProps,
} from "./AgentFindingsCard";

export const RepaymentFindings = (props: AgentFindingsProps) => (
  <AgentFindingsCard {...props} agent="repayment" />
);
