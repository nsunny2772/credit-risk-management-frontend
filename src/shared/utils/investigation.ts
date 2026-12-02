import * as yup from "yup";

const text = yup.string().required();
const amount = text.matches(/^-?\d+$/);
const date = text.test(
  "date",
  "Invalid date",
  (value) => value == null || Number.isFinite(Date.parse(value)),
);
const nullableDate = date.nullable().defined();
const collections = [
  "accounts",
  "loans",
  "instalments",
  "repayments",
  "transfers",
  "statements",
  "transactions",
] as const;
const rows = (fields: Record<string, yup.AnySchema>) =>
  yup
    .array()
    .of(yup.object({ id: text, ...fields }).required())
    .required();
const citation = yup.lazy((value) =>
  value?.kind === "record"
    ? yup.object({
        kind: text.oneOf(["record"]),
        collection: text.oneOf(collections),
        recordId: text,
        sourceRef: yup.string().nullable().defined(),
      })
    : yup.object({
        kind: text.oneOf(["policy"]),
        policyVersionId: text,
        version: text,
        clauseRef: text,
        contentSha256: text.matches(/^[a-f0-9]{64}$/),
      }),
);
const agent = yup
  .object({
    id: text,
    agent: text.oneOf(["repayment", "cash_flow"]),
    status: text.oneOf(["queued", "running", "completed", "failed"]),
    model: text,
    startedAt: nullableDate,
    completedAt: nullableDate,
    findings: yup
      .array()
      .of(
        yup.object({
          id: text,
          summary: text,
          conclusion: text.oneOf([
            "observation",
            "needs_verification",
            "inconclusive",
          ]),
          citations: yup.array().of(citation).required(),
          openQuestions: yup.array().of(text).required(),
        }),
      )
      .required(),
    error: yup
      .object({
        code: text,
        message: text,
        retryable: yup.boolean().required(),
      })
      .nullable()
      .defined(),
    toolCalls: yup.number().integer().min(0).required(),
  })
  .required();

export const investigationRunSchema = yup
  .object({
    id: text,
    caseId: text,
    createdAt: date,
    completedAt: nullableDate,
    inputs: yup
      .object({
        borrower: yup
          .object({
            id: text,
            name: text,
            assessmentDate: date,
            synthetic: yup.boolean().oneOf([true]).required(),
          })
          .required(),
        evidence: yup
          .object({
            accounts: rows({
              label: text,
              maskedNumber: text,
              currency: text.oneOf(["INR"]),
            }),
            loans: rows({
              product: text,
              principalPaise: amount,
              openedOn: date,
            }),
            instalments: rows({
              loanId: text,
              dueOn: date,
              principalPaise: amount,
              interestPaise: amount,
              sourceRef: text,
            }),
            repayments: rows({
              instalmentId: text,
              amountPaise: amount,
              postedOn: date,
              verifiedAt: date,
              sourceRef: text,
            }),
            transfers: rows({
              accountId: text,
              amountPaise: amount,
              receivedOn: date,
              reference: text,
              status: text.oneOf(["unallocated"]),
              sourceRef: text,
            }),
            statements: rows({
              accountId: text,
              period: date,
              status: text.oneOf([
                "missing",
                "pending_verification",
                "verified",
              ]),
              sourceRef: yup.string().nullable().defined(),
              verifiedAt: nullableDate,
            }),
            transactions: rows({
              statementId: text,
              bookedOn: date,
              amountPaise: amount,
              description: text,
              sourceRef: text,
            }),
          })
          .required(),
      })
      .required(),
    agents: yup
      .object({ repayment: agent, cash_flow: agent })
      .required()
      .test(
        "roles",
        "Agent roles do not match",
        (value) =>
          value?.repayment?.agent === "repayment" &&
          value?.cash_flow?.agent === "cash_flow",
      ),
    followUp: yup
      .object({
        from: text.oneOf(["repayment", "cash_flow"]),
        to: text.oneOf(["repayment", "cash_flow"]),
        question: text,
        triggeringFindingId: text,
      })
      .nullable()
      .defined()
      .test(
        "cross-agent",
        "Invalid follow-up",
        (value) => !value || value.from !== value.to,
      ),
  })
  .required();
