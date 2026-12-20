/**
 * Conventions for consuming next-safe-action results (errors arrive as DATA,
 * not exceptions):
 *
 *  - Forms: return the raw result from the mutation and call
 *    `applyActionErrors(formApi, result)` (see ~/utils/form).
 *  - Fire-and-toast buttons (admin actions, revoke session, ...): use
 *    `getActionError` and toast the message.
 *  - Queries and optimistic updates: wrap the result in `unwrapActionResult`
 *    so react-query sees a real error (rollback / retry / error state).
 */
export type ActionResult<TData = unknown> =
  | {
      data?: TData;
      serverError?: string;
      validationErrors?: unknown;
    }
  | undefined;

/** A user-presentable message if the action failed, otherwise `undefined`. */
export function getActionError(result: ActionResult): string | undefined {
  if (result?.serverError) {
    return result.serverError;
  }
  return result?.validationErrors ? "Invalid input." : undefined;
}

/** Returns the result untouched, or throws an `Error` if the action failed. */
export function unwrapActionResult<TResult extends ActionResult>(
  result: TResult
): TResult {
  const message = getActionError(result);
  if (message) {
    throw new Error(message);
  }
  return result;
}
