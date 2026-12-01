import { useQuery } from "@tanstack/react-query";
import { http } from "@src/interceptor/interceptor";
import type { HealthResponse } from "@src/models/health.model";
import { QueryKey } from "@src/constants/QueryKey";
export const getHealth = async () =>
  (await http.get<HealthResponse>("/health/ready")).data;
export const useHealth = () =>
  useQuery({ queryKey: QueryKey.HEALTH, queryFn: getHealth });
