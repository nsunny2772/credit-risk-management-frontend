import * as yup from "yup";

const cell = yup.object({
  blockId: yup.string().required(),
  text: yup.string().defined(),
  row: yup.number().integer().positive().required(),
  column: yup.number().integer().positive().required(),
  confidence: yup.number().nullable().defined(),
});
const element = yup.object({
  id: yup.string().required(),
  text: yup.string().defined(),
  confidence: yup.number().nullable().defined(),
  table: yup
    .object({ cells: yup.array(cell).required() })
    .nullable()
    .defined(),
});
export const statementSourceSchema = yup.object({
  documentId: yup.string().uuid().required(),
  sourceSha256: yup
    .string()
    .matches(/^[a-f0-9]{64}$/)
    .required(),
  pages: yup
    .array(
      yup.object({
        pageNumber: yup.number().integer().positive().required(),
        elements: yup.array(element).required(),
      }),
    )
    .max(1000)
    .required(),
});
