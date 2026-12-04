export interface ExtractedField {
  value: string | null;
  regionIds: number[];
  confidence: number | null;
  uncertain: boolean;
}

export interface ExtractedStatement {
  engine: string;
  version: string;
  regions: {
    page: 1;
    text: string;
    confidence: number;
    box: [number, number, number, number];
  }[];
  borrowerId: ExtractedField;
  accountId: ExtractedField;
  period: ExtractedField;
  currency: ExtractedField;
  openingPaise: ExtractedField;
  closingPaise: ExtractedField;
  transactions: {
    row: number;
    page: 1;
    bookedOn: ExtractedField;
    description: ExtractedField;
    amountPaise: ExtractedField;
  }[];
  warnings: string[];
}

export interface StatementExtraction {
  id: string;
  caseId: string;
  documentId: string;
  status: "running" | "succeeded" | "failed";
  createdAt: string;
  completedAt: string | null;
  result: ExtractedStatement | null;
  error: { code: string; message: string } | null;
}

export interface StatementValues {
  borrowerId: string;
  accountId: string;
  period: string;
  currency: "INR";
  openingPaise: string;
  closingPaise: string;
  transactions: {
    bookedOn: string;
    amountPaise: string;
    description: string;
    page: 1;
    row: number;
  }[];
}

export interface StatementVerification {
  id: string;
  caseId: string;
  documentId: string;
  extractionId: string;
  statementId: string;
  verifiedAt: string;
  values: StatementValues;
}
