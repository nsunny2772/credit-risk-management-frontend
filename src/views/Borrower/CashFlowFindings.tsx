import {
  AgentFindingsCard,
  type AgentFindingsProps,
} from "./AgentFindingsCard";

export const CashFlowFindings = (props: AgentFindingsProps) => (
  <AgentFindingsCard {...props} agent="cash_flow" />
);
