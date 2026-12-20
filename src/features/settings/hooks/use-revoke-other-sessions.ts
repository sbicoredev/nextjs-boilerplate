"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { toast } from "~/components/ui/toast";
import { getActionError } from "~/lib/action-result";

import { revokeOtherSessionsAction } from "../actions/session-action";

export const useRevokeOtherSessions = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => revokeOtherSessionsAction(),
    onSuccess: (result) => {
      const error = getActionError(result);
      if (error) {
        toast.add({ type: "error", description: error });
        return;
      }
      toast.add({ type: "success", description: "All Sessions terminated." });
      queryClient.invalidateQueries({ queryKey: ["sessions"] });
    },
  });
};
