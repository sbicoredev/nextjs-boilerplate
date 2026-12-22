"use client";

import { LaptopIcon, Loader2Icon, LogOutIcon, PhoneIcon } from "lucide-react";
import { UAParser } from "ua-parser-js";

import { ButtonSpinner } from "~/components/button-spinner";
import { Badge } from "~/components/ui/badge";
import { Separator } from "~/components/ui/separator";

import { useListSessions } from "../../hooks/use-list-sessions";
import { useRevokeOtherSessions } from "../../hooks/use-revoke-other-sessions";
import { useRevokeSession } from "../../hooks/use-revoke-session";

export const UserSessions = () => {
  const { data: sessions, isPending } = useListSessions();

  const { mutate: revokeOtherSessions, isPending: isTerminatingAll } =
    useRevokeOtherSessions();
  const { mutate: revokeSession, isPending: isTerminating } =
    useRevokeSession();

  return (
    <div className="space-y-4">
      {isPending ? (
        <div className="flex min-h-20 items-center justify-center">
          <Loader2Icon className="size-10 animate-spin" />
        </div>
      ) : (
        sessions?.map((session) => {
          const ua = new UAParser(session.userAgent ?? "");
          const createdAt = new Date(session.createdAt);
          return (
            <div key={session.id}>
              <div className="flex gap-4">
                {ua.getDevice().type === "mobile" ? (
                  <PhoneIcon className="size-10" />
                ) : (
                  <LaptopIcon className="size-10" />
                )}
                <div className="space-y-1 text-sm text-muted-foreground">
                  <p className="flex gap-2 text-base font-semibold text-foreground">
                    {ua.getOS().name} ({ua.getCPU().toString()})
                    {session.isCurrent ? <Badge>This Device</Badge> : null}
                  </p>
                  <p>
                    {ua?.getBrowser().name} • {ua?.getBrowser().version}
                  </p>
                  <p className="text-xs">
                    IP:
                    {`${session.ipAddress ?? "Unknown"} ${createdAt.toDateString()} ${createdAt.toLocaleTimeString()}`}
                  </p>
                </div>
                {!session.isCurrent && (
                  <ButtonSpinner
                    className="ms-auto"
                    onClick={() => revokeSession({ sessionId: session.id })}
                    size="sm"
                    spin={isTerminating}
                    variant="destructive"
                  >
                    <LogOutIcon className="mr-1 h-4 w-4" />
                    Revoke
                  </ButtonSpinner>
                )}
              </div>
              <Separator className="mt-4" />
            </div>
          );
        })
      )}
      <div className="flex justify-between">
        <p className="text-xs text-muted-foreground">
          Last checked: {new Date().toDateString()}
        </p>
        <ButtonSpinner
          disabled={sessions?.length === 0}
          onClick={() => revokeOtherSessions()}
          size="sm"
          spin={isTerminatingAll}
          variant="destructive"
        >
          Revoke All Sessions
        </ButtonSpinner>
      </div>
    </div>
  );
};
