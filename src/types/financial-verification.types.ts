export interface SignedStatementArtifact {
  url: string;
  expiresAt: string;
  sha256: string;
}
export interface BorrowerExtraction {
  id: string;
  documentId: string;
  status: string;
  sourceSha256: string;
  normalized: SignedStatementArtifact | null;
  errorCode: string | null;
}
export interface StatementSourceInput {
  documentId: string;
  sourceSha256: string;
  artifact: SignedStatementArtifact;
}
export interface StatementCell {
  blockId: string;
  text: string;
  row: number;
  column: number;
  confidence: number | null;
}
export interface StatementElement {
  id: string;
  text: string;
  confidence: number | null;
  table: { cells: StatementCell[] } | null;
}
export interface StatementPage {
  pageNumber: number;
  elements: StatementElement[];
}
export interface StatementSource {
  documentId: string;
  sourceSha256: string;
  pages: StatementPage[];
}
export interface FinancialSourceChoice {
  id: string;
  page: number;
  elementId: string;
  quote: string;
  amountPaise: string;
  confidence: number | null;
  label: string;
}
export interface FinancialSourceChoicesInput {
  page?: StatementPage;
}
export interface VerificationValues {
  period: string;
  verificationReason: string;
  inputs: { type: string; sourceId: string }[];
}
