import { useQuery } from "@tanstack/react-query";
import { orpc } from "./api";

/** Review deadlines and early-warning thresholds in force (undefined while loading). */
export function useReviewRules() {
  return useQuery({ ...orpc.admin.settings.rules.queryOptions(), staleTime: 5 * 60_000 }).data;
}
