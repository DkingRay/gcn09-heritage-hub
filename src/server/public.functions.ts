// Server functions for public pages and public forms.
// Server-only modules are loaded inside handlers so they never reach the browser bundle.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

async function server() {
  const [{ getDb, schema }, orm] = await Promise.all([
    import("./db.server"),
    import("drizzle-orm"),
  ]);
  return { db: getDb(), schema, ...orm };
}

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));

/* ------------------------------------------------------------------ Reads */

export const getProjects = createServerFn({ method: "GET" })
  .validator(
    z.object({
      featured: z.boolean().optional(),
      limit: z.number().int().positive().max(100).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { db, schema, and, eq, sql } = await server();
    const t = schema.projects;
    const where = data.featured
      ? and(eq(t.is_published, true), eq(t.is_featured, true))
      : eq(t.is_published, true);
    const query = db
      .select()
      .from(t)
      .where(where)
      .orderBy(sql`${t.project_date} desc nulls last`);
    return data.limit ? query.limit(data.limit) : query;
  });

export const getProject = createServerFn({ method: "GET" })
  .validator(z.object({ slug: z.string().max(200) }))
  .handler(async ({ data }) => {
    const { db, schema, and, eq } = await server();
    const t = schema.projects;
    const [row] = await db
      .select()
      .from(t)
      .where(and(eq(t.slug, data.slug), eq(t.is_published, true)))
      .limit(1);
    return row ?? null;
  });

export const getEvents = createServerFn({ method: "GET" })
  .validator(z.object({ limit: z.number().int().positive().max(100).optional() }))
  .handler(async ({ data }) => {
    const { db, schema, eq, sql } = await server();
    const t = schema.events;
    const query = db
      .select()
      .from(t)
      .where(eq(t.is_published, true))
      .orderBy(sql`${t.event_date} asc nulls last`);
    return data.limit ? query.limit(data.limit) : query;
  });

export const getNews = createServerFn({ method: "GET" })
  .validator(z.object({ limit: z.number().int().positive().max(100).optional() }))
  .handler(async ({ data }) => {
    const { db, schema, eq, sql } = await server();
    const t = schema.newsPosts;
    const query = db
      .select()
      .from(t)
      .where(eq(t.is_published, true))
      .orderBy(sql`${t.published_at} desc nulls last`);
    return data.limit ? query.limit(data.limit) : query;
  });

export const getNewsPost = createServerFn({ method: "GET" })
  .validator(z.object({ slug: z.string().max(200) }))
  .handler(async ({ data }) => {
    const { db, schema, and, eq } = await server();
    const t = schema.newsPosts;
    const [row] = await db
      .select()
      .from(t)
      .where(and(eq(t.slug, data.slug), eq(t.is_published, true)))
      .limit(1);
    return row ?? null;
  });

export const getStats = createServerFn({ method: "GET" }).handler(async () => {
  const { db, schema, asc } = await server();
  return db.select().from(schema.impactStats).orderBy(asc(schema.impactStats.sort_order));
});

export const getSpotlights = createServerFn({ method: "GET" }).handler(async () => {
  const { db, schema, and, eq } = await server();
  const m = schema.members;
  const rows = await db
    .select({
      id: m.id,
      first_name: m.first_name,
      last_name: m.last_name,
      preferred_name: m.preferred_name,
      photo_url: m.photo_url,
      profession: m.profession,
      organisation: m.organisation,
      city: m.city,
      state: m.state,
      country: m.country,
      spotlight_bio: m.spotlight_bio,
      spotlight_achievement: m.spotlight_achievement,
      spotlight_contribution: m.spotlight_contribution,
    })
    .from(m)
    .where(and(eq(m.is_spotlight, true), eq(m.status, "active")));
  // Photos are private files; hand out the address that checks access.
  return rows.map((r) => ({ ...r, photo_url: r.photo_url ? `/api/photos/${r.id}` : null }));
});

export const getGallery = createServerFn({ method: "GET" }).handler(async () => {
  const { db, schema, desc } = await server();
  const [albums, images] = await Promise.all([
    db.select().from(schema.galleryAlbums).orderBy(desc(schema.galleryAlbums.created_at)),
    db.select().from(schema.galleryImages).orderBy(desc(schema.galleryImages.created_at)),
  ]);
  return { albums, images };
});

/* ------------------------------------------------------------------ Forms */

export const submitContactMessage = createServerFn({ method: "POST" })
  .validator(
    z.object({
      name: z.string().trim().min(2).max(100),
      email: z.string().trim().email().max(255),
      phone: optionalText(30),
      subject: optionalText(150),
      message: z.string().trim().min(10).max(2000),
    }),
  )
  .handler(async ({ data }) => {
    const { db, schema } = await server();
    await db.insert(schema.contactMessages).values(data);
    return { ok: true };
  });

export const submitVolunteerApplication = createServerFn({ method: "POST" })
  .validator(
    z.object({
      name: z.string().trim().min(2).max(120),
      email: z.string().trim().email().max(255),
      phone: optionalText(30),
      interest_area: optionalText(120),
      skills: optionalText(500),
      availability: optionalText(200),
      message: optionalText(1500),
    }),
  )
  .handler(async ({ data }) => {
    const { db, schema } = await server();
    await db.insert(schema.volunteerApplications).values(data);
    return { ok: true };
  });

export const submitSupportPledge = createServerFn({ method: "POST" })
  .validator(
    z.object({
      name: optionalText(120),
      email: z.string().trim().email().max(255),
      phone: optionalText(30),
      cause: z.string().trim().min(1).max(120),
      amount: z.number().min(0).max(1_000_000_000),
      message: optionalText(1000),
    }),
  )
  .handler(async ({ data }) => {
    const { db, schema } = await server();
    await db.insert(schema.supportPledges).values(data);
    return { ok: true };
  });

/* ------------------------------------------------------------ Members only */

export const registerForEvent = createServerFn({ method: "POST" })
  .validator(z.object({ eventId: z.string().uuid() }))
  .handler(async ({ data }) => {
    const [{ db, schema, and, eq }, { requireUser }] = await Promise.all([
      server(),
      import("./session.server"),
    ]);
    const user = await requireUser();
    const [event] = await db
      .select({ open: schema.events.registration_open })
      .from(schema.events)
      .where(and(eq(schema.events.id, data.eventId), eq(schema.events.is_published, true)))
      .limit(1);
    if (!event) throw new Error("This event could not be found.");
    if (!event.open) throw new Error("Registration for this event is closed.");

    const [member] = await db
      .select({
        first: schema.members.first_name,
        last: schema.members.last_name,
        phone: schema.members.phone,
      })
      .from(schema.members)
      .where(eq(schema.members.user_id, user.id))
      .limit(1);

    const inserted = await db
      .insert(schema.eventRegistrations)
      .values({
        event_id: data.eventId,
        user_id: user.id,
        email: user.email,
        full_name: member ? `${member.first} ${member.last}` : user.name,
        phone: member?.phone ?? null,
      })
      .onConflictDoNothing()
      .returning({ id: schema.eventRegistrations.id });
    return { alreadyRegistered: inserted.length === 0 };
  });
