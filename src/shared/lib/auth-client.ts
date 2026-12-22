import { createAuthClient } from "better-auth/react";

import { clientEnv } from "~/env/client";

export const authClient = createAuthClient({
  baseURL: clientEnv.NEXT_PUBLIC_APP_URL,
  fetchOptions: {
    onError: (ctx) => {
      console.error(ctx.error.message);
    },
  },
});
