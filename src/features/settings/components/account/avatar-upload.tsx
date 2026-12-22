"use client";

import { Button } from "~/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import { toast } from "~/components/ui/toast";
import { UserAvatar } from "~/components/user-avatar";
import { AVATAR_MAX_BYTES, AVATAR_MAX_MB } from "~/constants/limits";
import { useAuth } from "~/contexts/auth-context";

import { useUpdateAvatar } from "../../hooks/use-avatar";

export const AvatarUpload = () => {
  const { user } = useAuth();
  const { mutate, isPending } = useUpdateAvatar();

  return (
    <Field>
      <FieldLabel htmlFor="avatar">Profile picture</FieldLabel>
      <div className="flex items-center gap-4">
        <UserAvatar alt={user.name} className="size-20" src={user.image} />
        <Input
          accept="image/png,image/jpeg,image/webp"
          disabled={isPending}
          id="avatar"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) {
              return;
            }
            if (file.size > AVATAR_MAX_BYTES) {
              toast.add({
                type: "error",
                description: `Choose an image of ${AVATAR_MAX_MB} MB or less.`,
              });
              return;
            }
            mutate(file);
          }}
          type="file"
        />
        {user.image ? (
          <Button
            disabled={isPending}
            onClick={() => mutate(null)}
            type="button"
            variant="outline"
          >
            Remove
          </Button>
        ) : null}
      </div>
      <FieldDescription>
        PNG, JPEG or WebP, up to {AVATAR_MAX_MB} MB.
      </FieldDescription>
    </Field>
  );
};
