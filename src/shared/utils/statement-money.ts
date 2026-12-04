export const statementMoneyToPaise = (value: string) => {
  if (!/^-?\d{1,13}(?:\.\d{1,2})?$/.test(value.trim()))
    throw new Error("Enter an INR amount with at most two decimal places.");
  const negative = value.trim().startsWith("-");
  const [whole, fraction = ""] = value.trim().replace("-", "").split(".");
  return (
    (negative ? -1n : 1n) *
    (BigInt(whole!) * 100n + BigInt(fraction.padEnd(2, "0")))
  ).toString();
};

export const statementPaiseToMoney = (value: string | null) => {
  if (value === null) return "";
  const amount = BigInt(value);
  const absolute = amount < 0n ? -amount : amount;
  return `${amount < 0n ? "-" : ""}${absolute / 100n}.${String(absolute % 100n).padStart(2, "0")}`;
};
