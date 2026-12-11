import type {
  FinancialSourceChoice,
  FinancialSourceChoicesInput,
} from "@src/types/financial-verification.types";

export const sourceAmountToPaise = (quote: string) => {
  const text = quote.trim().replace(/^(?:₹|INR)\s*/, "");
  if (
    !/^-?(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})*,\d{3})(?:\.\d{1,2})?$/.test(
      text,
    )
  )
    return null;
  const [whole = "", fraction = ""] = text.replace(/[-,]/g, "").split(".");
  if (!whole) return null;
  const value =
    (BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"))) *
    (text.startsWith("-") ? -1n : 1n);
  const result = value.toString();
  return /^-?(0|[1-9]\d{0,16})$/.test(result) ? result : null;
};
export const financialSourceChoices = ({
  page,
}: FinancialSourceChoicesInput): FinancialSourceChoice[] => {
  if (!page) return [];
  const choices: FinancialSourceChoice[] = [];
  for (const element of page.elements) {
    const values = element.table?.cells.map((cell) => ({
      text: cell.text,
      confidence: cell.confidence,
      label: `row ${cell.row}, column ${cell.column}`,
    })) ?? [
      {
        text: element.text,
        confidence: element.confidence,
        label: "source text",
      },
    ];
    for (const [index, value] of values.entries()) {
      const quote = value.text.trim();
      const amountPaise = sourceAmountToPaise(quote);
      if (amountPaise === null) continue;
      choices.push({
        id: `${element.id}:${index}`,
        page: page.pageNumber,
        elementId: element.id,
        quote,
        amountPaise,
        confidence: value.confidence,
        label: `${quote} · ${value.label}`,
      });
    }
  }
  return choices;
};
