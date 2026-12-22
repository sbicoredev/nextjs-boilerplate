import { getCurrentSession } from "~/server/auth/get-current-session";
import { readAvatar } from "~/server/storage/avatars";

type Context = { params: Promise<{ userId: string; file: string }> };

/** Serves avatars from a private bucket to signed-in users. */
export async function GET(_request: Request, { params }: Context) {
  if (!(await getCurrentSession())) {
    return new Response(null, { status: 401 });
  }
  const { userId, file } = await params;
  const avatar = await readAvatar(userId, file);
  if (!avatar) {
    return new Response(null, { status: 404 });
  }
  return new Response(new Uint8Array(avatar), {
    headers: {
      "Content-Type": "image/webp",
      // Every upload gets a new file name, so a URL's content never changes.
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
