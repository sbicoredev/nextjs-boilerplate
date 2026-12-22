"use client";

import Link from "next/link";

import { Button } from "~/components/ui/button";
import { AUTH_ROUTES } from "~/constants/auth";
import { authClient } from "~/lib/auth-client";

export const HomeCta = () => {
  const { data } = authClient.useSession();
  return (
    <Button
      className="hidden sm:flex"
      nativeButton={false}
      render={<Link href={data?.user ? "/dashboard" : AUTH_ROUTES.signIn} />}
      size="sm"
    >
      {data?.user ? "Go To Dashboard" : "Get Started"}
    </Button>
  );
};
