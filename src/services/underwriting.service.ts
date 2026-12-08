import axios from "axios";

import { getAuthClient } from "@src/services/auth.service";

export interface Organization {
  id: string;
  name: string;
  role: string;
}
export interface LoanApplication {
  id: string;
  organizationId: string;
  borrowerName: string;
  borrowerType: string;
  productCode: string;
  requestedAmountPaise: string;
  termMonths: number;
  purpose: string;
  currency: "INR";
  status: string;
  createdAt: string;
}
export interface ApplicationWorkspace {
  application: LoanApplication;
  score: { status: string; value: number | null; reason: string };
  eligibility: { status: string; recommendation: string | null };
  agents: { id: string; name: string; status: string }[];
  limitations: string[];
}
export type NewApplication = Omit<
  LoanApplication,
  "id" | "organizationId" | "status" | "createdAt"
>;
export const underwritingHttp = axios.create({
  baseURL: `${import.meta.env.VITE_API_BASE_URL || ""}/api/underwriting`,
  timeout: 15000,
});
underwritingHttp.interceptors.request.use(async (config) => {
  const { data, error } = await getAuthClient().getSession();
  if (error || !data?.session?.token)
    throw new Error("Sign in again to access your organization");
  config.headers.Authorization = `Bearer ${data.session.token}`;
  return config;
});
export const underwritingApi = {
  organizations: async () =>
    (
      await underwritingHttp.get<{ organizations: Organization[] }>(
        "/organizations",
      )
    ).data.organizations,
  createOrganization: async (name: string) =>
    (await underwritingHttp.post<Organization>("/organizations", { name }))
      .data,
  applications: async (organizationId: string, after?: string) =>
    (
      await underwritingHttp.get<{
        applications: LoanApplication[];
        nextCursor: string | null;
      }>(`/organizations/${organizationId}/applications`, { params: { after } })
    ).data,
  application: async (organizationId: string, id: string) =>
    (
      await underwritingHttp.get<ApplicationWorkspace>(
        `/organizations/${organizationId}/applications/${id}`,
      )
    ).data,
  createApplication: async (
    organizationId: string,
    input: NewApplication,
    key: string,
  ) =>
    (
      await underwritingHttp.post<LoanApplication>(
        `/organizations/${organizationId}/applications`,
        input,
        { headers: { "Idempotency-Key": key } },
      )
    ).data,
};
