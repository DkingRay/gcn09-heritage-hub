// Uploads the signed-in member's profile photo to private Vercel Blob storage.
// Expects multipart form data with a "photo" file.
import { createFileRoute } from "@tanstack/react-router";

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export const Route = createFileRoute("/api/member-photo")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        // Only accept uploads from this site's own pages.
        const origin = request.headers.get("origin");
        if (origin && origin !== new URL(request.url).origin) {
          return Response.json({ error: "Forbidden" }, { status: 403 });
        }

        const [{ getDb, schema }, { getSessionUser }, { eq }, { put, del }] = await Promise.all([
          import("@/server/db.server"),
          import("@/server/session.server"),
          import("drizzle-orm"),
          import("@vercel/blob"),
        ]);

        const user = await getSessionUser(request.headers);
        if (!user) return Response.json({ error: "Please sign in first." }, { status: 401 });

        const form = await request.formData().catch(() => null);
        const file = form?.get("photo");
        if (!(file instanceof File)) {
          return Response.json({ error: "No photo was sent." }, { status: 400 });
        }
        const ext = TYPES[file.type];
        if (!ext) {
          return Response.json({ error: "Use a JPG, PNG or WebP image." }, { status: 400 });
        }
        if (file.size > MAX_BYTES) {
          return Response.json({ error: "The photo must be 5 MB or smaller." }, { status: 400 });
        }

        const db = getDb();
        const [member] = await db
          .select({ id: schema.members.id, photo_url: schema.members.photo_url })
          .from(schema.members)
          .where(eq(schema.members.user_id, user.id))
          .limit(1);
        if (!member) {
          return Response.json({ error: "No membership record found." }, { status: 404 });
        }

        const blob = await put(`members/${user.id}/profile.${ext}`, file, {
          access: "private",
          addRandomSuffix: true,
          contentType: file.type,
        });
        await db
          .update(schema.members)
          .set({ photo_url: blob.url })
          .where(eq(schema.members.id, member.id));
        if (member.photo_url) await del(member.photo_url).catch(() => undefined);

        return Response.json({ ok: true, url: `/api/photos/${member.id}?v=${Date.now()}` });
      },
    },
  },
});
