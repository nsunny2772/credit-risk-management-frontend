export interface HealthResponse {
  status: "ok" | "unavailable";
  database: "connected" | "not_configured" | "disconnected";
}
