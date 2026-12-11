import type { Download } from "@src/types/credit-workbench.types";

export const openWorkbenchDownload = ({ url }: Download) => {
  const address = new URL(url);
  if (!["http:", "https:"].includes(address.protocol))
    throw new Error("The download address is invalid");
  window.open(address.href, "_blank", "noopener,noreferrer");
};
