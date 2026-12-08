import { createAuthClient } from "@neon/auth";
import { BetterAuthVanillaAdapter } from "@neon/auth/vanilla/adapters";

const url = import.meta.env.VITE_NEON_AUTH_URL?.trim();
export const authConfigured = Boolean(url);
const createClient = (url: string) =>
  createAuthClient(url, { adapter: BetterAuthVanillaAdapter() });
let client: ReturnType<typeof createClient> | undefined;
export const getAuthClient = () => {
  if (!url) throw new Error("Organization sign-in is not configured");
  client ??= createClient(url);
  return client;
};
