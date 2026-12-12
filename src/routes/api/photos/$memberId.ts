// Serves a member's private photo. Allowed for: the member themself, admins,
// and anyone when the member is an active, published spotlight.
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/photos/$memberId")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const [{ getDb, schema }, { getSessionUser }, { eq }, { get }] = await Promise.all([
          import("@/server/db.server"),
          import("@/server/session.server"),
          import("drizzle-orm"),
          import("@vercel/blob"),
        ]);

        if (!/^[0-9a-f-]{36}$/i.test(params.memberId)) {
          return new Response("Not found", { status: 404 });
        }
        const [member] = await getDb()
          .select({
            user_id: schema.members.user_id,
            photo_url: schema.members.photo_url,
            status: schema.members.status,
            is_spotlight: schema.members.is_spotlight,
          })
          .from(schema.members)
          .where(eq(schema.members.id, params.memberId))
          .limit(1);
        if (!member?.photo_url) return new Response("Not found", { status: 404 });

        const isPublic = member.status === "active" && member.is_spotlight;
        if (!isPublic) {
          const viewer = await getSessionUser(request.headers);
          if (!viewer || (viewer.id !== member.user_id && viewer.role !== "admin")) {
            return new Response("Not found", { status: 404 });
          }
        }

        const blob = await get(member.photo_url, { access: "private" });
        if (!blob || blob.statusCode !== 200) return new Response("Not found", { status: 404 });

        return new Response(blob.stream, {
          headers: {
            "Content-Type": blob.blob.contentType ?? "image/jpeg",
            "Cache-Control": isPublic ? "public, max-age=3600" : "private, max-age=3600",
            "X-Content-Type-Options": "nosniff",
          },
        });
      },
    },
  },
});
