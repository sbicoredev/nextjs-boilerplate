"use client";

import { useQuery } from "@tanstack/react-query";

import { QUERY_KEYS } from "~/constants/query-keys";
import { unwrapActionResult } from "~/utils/action-result";

import { listSessionsAction } from "../actions/session-action";

export const useListSessions = () =>
  useQuery({
    queryKey: QUERY_KEYS.sessions,
    queryFn: async () => {
      const result = unwrapActionResult(await listSessionsAction());
      return result?.data ?? [];
    },
  });
