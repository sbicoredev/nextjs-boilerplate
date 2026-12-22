"use client";

import type { QueryKey } from "@tanstack/react-query";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { toast } from "~/components/ui/toast";
import type { ActionResult } from "~/utils/action-result";
import { actionErrorMessage, actionFailed } from "~/utils/action-result";

type ResultData<TResult extends ActionResult> = NonNullable<TResult>["data"];

type Options<TInput, TResult extends ActionResult> = {
  /**
   * Toast a failed result (default). Forms that show the error inline pass
   * `false` and read `serverError` / `validationErrors` from `mutateAsync`.
   */
  toastErrors?: boolean;
  /** Toast shown after a successful result; a function can depend on the input. */
  successMessage?: string | ((input: TInput) => string);
  /** Query keys to invalidate after success. */
  invalidate?: readonly QueryKey[];
  /** `router.refresh()` after success, to re-render server components. */
  refresh?: boolean;
  /** Runs after success only; never for a `serverError` / `validationErrors` result. */
  onSuccess?: (data: ResultData<TResult>) => void | Promise<void>;
};

/**
 * The one way UI code calls a Server Action.
 *
 * It wraps `useMutation` and settles what every caller used to decide by
 * itself: a result with `serverError` or `validationErrors` is a FAILURE (not
 * a success) and never triggers the success toast, invalidation or refresh;
 * unexpected exceptions still reach the global MutationCache handler. The
 * return value is the plain mutation, and `mutateAsync` resolves with the full,
 * typed action result so forms can map field errors.
 */
export function useServerAction<TInput, TResult extends ActionResult>(
  action: (input: TInput) => Promise<TResult>,
  options: Options<TInput, TResult> = {}
) {
  const { toastErrors = true } = options;
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    // Not `mutationFn: action`: TanStack Query calls it as `fn(variables,
    // context)`, and a Server Action must only ever receive its own input (the
    // context holds the non-serializable QueryClient).
    mutationFn: (input: TInput) => action(input),
    onSuccess: async (result, input) => {
      if (actionFailed(result)) {
        const message = actionErrorMessage(result);
        if (toastErrors && message) {
          toast.add({ type: "error", description: message });
        }
        return;
      }
      const { successMessage } = options;
      const description =
        typeof successMessage === "function"
          ? successMessage(input)
          : successMessage;
      if (description) {
        toast.add({ type: "success", description });
      }
      for (const queryKey of options.invalidate ?? []) {
        queryClient.invalidateQueries({ queryKey });
      }
      if (options.refresh) {
        router.refresh();
      }
      await options.onSuccess?.(result?.data as ResultData<TResult>);
    },
  });
}
