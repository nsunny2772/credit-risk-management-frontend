export interface QueueJob {
  id: string;
  type: string;
  state: string;
  attempts: number;
  errorCode: string | null;
}
export interface QueueActivity {
  jobs: QueueJob[];
  sampled: true;
  scanned: number;
}
export interface QueueStateInput {
  state: "failed" | "active" | "waiting" | "delayed";
}
export interface DependencyStatus {
  status: string;
  database: string;
  queue: string;
}
