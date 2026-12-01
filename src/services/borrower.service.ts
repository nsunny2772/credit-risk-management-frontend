import { useQuery } from "@tanstack/react-query";

import { http } from "@src/interceptor/interceptor";
import type {
  Borrower,
  BorrowerWorkspace,
  Policy,
} from "@src/models/borrower.model";

export const getBorrowers = async () =>
  (await http.get<{ borrowers: Borrower[] }>("/api/borrowers")).data.borrowers;

export const getBorrower = async (id: string) =>
  (
    await http.get<BorrowerWorkspace>(
      `/api/borrowers/${encodeURIComponent(id)}`,
    )
  ).data;

export const getPolicies = async () =>
  (await http.get<{ policies: Policy[] }>("/api/policies")).data.policies;

export const useBorrowers = () =>
  useQuery({ queryKey: ["borrowers"], queryFn: getBorrowers });

export const useBorrower = (id: string) =>
  useQuery({
    queryKey: ["borrower", id],
    queryFn: () => getBorrower(id),
    enabled: Boolean(id),
  });

export const usePolicies = () =>
  useQuery({ queryKey: ["policies"], queryFn: getPolicies });
