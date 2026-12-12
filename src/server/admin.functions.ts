// Admin-only server functions. Every handler first checks, on the server, that
// the caller is signed in with the "admin" role.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const ADMIN_TABLES = [
  "members",
  "events",
  "event_registrations",
  "news_posts",
  "projects",
  "announcements",
  "impact_stats",
  "site_content",
  "contact_messages",
  "volunteer_applications",
  "support_pledges",
  "gallery_albums",
  "gallery_images",
] as const;
export type AdminTable = (typeof ADMIN_TABLES)[number];

/** Columns that are set by the system and never written from the admin screens. */
const PROTECTED = new Set([
  "id",
  "created_at",
  "updated_at",
  "user_id",
  "membership_id",
  "photo_url",
]);
/** Tables where admins edit or remove rows but never create them by hand. */
const NO_INSERT = new Set<AdminTable>(["members", "event_registrations"]);

async function adminContext() {
  const [{ requireAdmin }, { getDb, schema }, orm] = await Promise.all([
    import("./session.server"),
    import("./db.server"),
    import("drizzle-orm"),
  ]);
  const admin = await requireAdmin();
  const tables = {
    members: schema.members,
    events: schema.events,
    event_registrations: schema.eventRegistrations,
    news_posts: schema.newsPosts,
    projects: schema.projects,
    announcements: schema.announcements,
    impact_stats: schema.impactStats,
    site_content: schema.siteContent,
    contact_messages: schema.contactMessages,
    volunteer_applications: schema.volunteerApplications,
    support_pledges: schema.supportPledges,
    gallery_albums: schema.galleryAlbums,
    gallery_images: schema.galleryImages,
  } as const;
  return { admin, db: getDb(), schema, tables, ...orm };
}

type Ctx = Awaited<ReturnType<typeof adminContext>>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyColumn = any;

function columnsOf(ctx: Ctx, table: AdminTable): Record<string, AnyColumn> {
  return ctx.getTableColumns(ctx.tables[table]) as Record<string, AnyColumn>;
}

function primaryKey(ctx: Ctx, table: AdminTable) {
  const cols = columnsOf(ctx, table);
  return table === "site_content" ? cols["key"] : cols["id"];
}

/** Keep only real, writable columns; turn "" into null for optional columns. */
function cleanValues(ctx: Ctx, table: AdminTable, values: Record<string, unknown>) {
  const cols = columnsOf(ctx, table);
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(values)) {
    const col = cols[key];
    if (!col || PROTECTED.has(key)) continue;
    if (table === "site_content" && key === "key") {
      out[key] = value;
      continue;
    }
    out[key] = value === "" && !col.notNull ? null : value;
  }
  return out;
}

const tableSchema = z.enum(ADMIN_TABLES);

export const adminList = createServerFn({ method: "GET" })
  .validator(
    z.object({
      table: tableSchema,
      order: z.string().max(60).optional(),
      ascending: z.boolean().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await adminContext();
    const cols = columnsOf(ctx, data.table);
    const orderCol = cols[data.order ?? "created_at"] ?? primaryKey(ctx, data.table);
    const direction = data.ascending ? ctx.sql`asc nulls last` : ctx.sql`desc nulls last`;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rows: any[] = await ctx.db
      .select()
      .from(ctx.tables[data.table])
      .orderBy(ctx.sql`${orderCol} ${direction}`);
    return rows;
  });

export const adminOverview = createServerFn({ method: "GET" }).handler(async () => {
  const ctx = await adminContext();
  const { db, tables, count, eq } = ctx;
  const total = async (table: AdminTable, where?: ReturnType<typeof eq>) => {
    const [row] = await db.select({ n: count() }).from(tables[table]).where(where);
    return row?.n ?? 0;
  };
  const [members, pending, active, events, news, projects, pledges, messages, volunteers] =
    await Promise.all([
      total("members"),
      total("members", eq(tables.members.status, "pending")),
      total("members", eq(tables.members.status, "active")),
      total("events"),
      total("news_posts"),
      total("projects"),
      total("support_pledges"),
      total("contact_messages"),
      total("volunteer_applications"),
    ]);
  return { members, pending, active, events, news, projects, pledges, messages, volunteers };
});

export const adminInsert = createServerFn({ method: "POST" })
  .validator(z.object({ table: tableSchema, values: z.record(z.string(), z.unknown()) }))
  .handler(async ({ data }) => {
    const ctx = await adminContext();
    if (NO_INSERT.has(data.table)) throw new Error("Rows can't be added to this table by hand.");
    await ctx.db
      .insert(ctx.tables[data.table])
      .values(cleanValues(ctx, data.table, data.values) as never);
  });

export const adminUpdate = createServerFn({ method: "POST" })
  .validator(
    z.object({
      table: tableSchema,
      id: z.string().min(1).max(200),
      values: z.record(z.string(), z.unknown()),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await adminContext();
    const values = cleanValues(ctx, data.table, data.values);
    delete values["key"];
    if (Object.keys(values).length === 0) return;
    await ctx.db
      .update(ctx.tables[data.table])
      .set(values as never)
      .where(ctx.eq(primaryKey(ctx, data.table), data.id));
  });

export const adminDelete = createServerFn({ method: "POST" })
  .validator(z.object({ table: tableSchema, id: z.string().min(1).max(200) }))
  .handler(async ({ data }) => {
    const ctx = await adminContext();
    if (data.table === "members") {
      // Removing a member removes their login too (and, by cascade, their registrations).
      const [row] = await ctx.db
        .select({ user_id: ctx.tables.members.user_id, photo_url: ctx.tables.members.photo_url })
        .from(ctx.tables.members)
        .where(ctx.eq(ctx.tables.members.id, data.id))
        .limit(1);
      if (!row) return;
      if (row.user_id === ctx.admin.id) throw new Error("You can't delete your own account here.");
      await ctx.db.delete(ctx.schema.user).where(ctx.eq(ctx.schema.user.id, row.user_id));
      if (row.photo_url) {
        const { del } = await import("@vercel/blob");
        await del(row.photo_url).catch(() => undefined);
      }
      return;
    }
    await ctx.db.delete(ctx.tables[data.table]).where(ctx.eq(primaryKey(ctx, data.table), data.id));
  });

/* ------------------------------------------------------------------ Roles */

export const adminListUsers = createServerFn({ method: "GET" }).handler(async () => {
  const ctx = await adminContext();
  const { user } = ctx.schema;
  return ctx.db
    .select({ id: user.id, name: user.name, email: user.email, role: user.role })
    .from(user)
    .orderBy(ctx.asc(user.name));
});

export const adminSetRole = createServerFn({ method: "POST" })
  .validator(z.object({ userId: z.string().min(1).max(100), role: z.enum(["member", "admin"]) }))
  .handler(async ({ data }) => {
    const ctx = await adminContext();
    if (data.userId === ctx.admin.id && data.role !== "admin") {
      throw new Error("You can't remove your own admin access.");
    }
    await ctx.db
      .update(ctx.schema.user)
      .set({ role: data.role, updatedAt: new Date() })
      .where(ctx.eq(ctx.schema.user.id, data.userId));
  });

/** Admin view of a member's private photo address. */
export function memberPhotoSrc(member: { id: string; photo_url: string | null }) {
  return member.photo_url ? `/api/photos/${member.id}` : null;
}
