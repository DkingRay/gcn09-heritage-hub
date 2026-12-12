// Database layout for Neon (Postgres), defined with Drizzle.
// `npm run db:generate` turns changes here into SQL migrations in /drizzle,
// and `npm run db:migrate` applies them to the database in DATABASE_URL.
//
// Content tables keep snake_case property names so rows look the same as they
// did under Supabase and the UI code can use them unchanged.
import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  integer,
  numeric,
  pgEnum,
  pgSequence,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

const createdAt = () =>
  timestamp("created_at", { withTimezone: true, mode: "string" }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true, mode: "string" })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date().toISOString());

/* ------------------------------------------------------------ Better Auth */
// Field names here are the ones Better Auth expects; columns are snake_case.

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  /** "member" or "admin". Only the server or an existing admin can change it. */
  role: text("role").notNull().default("member"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  token: text("token").notNull().unique(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ---------------------------------------------------------------- Members */

export const membershipStatus = pgEnum("membership_status", [
  "pending",
  "active",
  "suspended",
  "inactive",
]);

export const membershipSeq = pgSequence("membership_seq", { startWith: 1 });

export const members = pgTable("members", {
  id: uuid("id").primaryKey().defaultRandom(),
  user_id: text("user_id")
    .notNull()
    .unique()
    .references(() => user.id, { onDelete: "cascade" }),
  // e.g. GCN09-2026-0001, assigned by the database.
  membership_id: text("membership_id")
    .notNull()
    .unique()
    .default(
      sql`('GCN09-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('membership_seq')::text, 4, '0'))`,
    ),
  first_name: text("first_name").notNull(),
  middle_name: text("middle_name"),
  last_name: text("last_name").notNull(),
  preferred_name: text("preferred_name"),
  gender: text("gender"),
  date_of_birth: date("date_of_birth"),
  /** Vercel Blob URL of a private photo. Serve it through /api/photos/<member id>. */
  photo_url: text("photo_url"),
  phone: text("phone"),
  whatsapp: text("whatsapp"),
  email: text("email").notNull(),
  address: text("address"),
  city: text("city"),
  state: text("state"),
  country: text("country"),
  set_year: text("set_year").notNull().default("2009"),
  house: text("house"),
  class_department: text("class_department"),
  year_joined: text("year_joined"),
  graduation_year: text("graduation_year"),
  student_id: text("student_id"),
  school_notes: text("school_notes"),
  employment_type: text("employment_type"),
  profession: text("profession"),
  job_title: text("job_title"),
  organisation: text("organisation"),
  industry: text("industry"),
  business_name: text("business_name"),
  business_website: text("business_website"),
  linkedin: text("linkedin"),
  professional_location: text("professional_location"),
  emergency_contact_name: text("emergency_contact_name"),
  emergency_contact_relationship: text("emergency_contact_relationship"),
  emergency_contact_phone: text("emergency_contact_phone"),
  interests: text("interests")
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  skills: text("skills")
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  other_interest: text("other_interest"),
  status: membershipStatus("status").notNull().default("pending"),
  show_in_directory: boolean("show_in_directory").notNull().default(true),
  show_phone: boolean("show_phone").notNull().default(false),
  show_email: boolean("show_email").notNull().default(false),
  show_organisation: boolean("show_organisation").notNull().default(true),
  is_spotlight: boolean("is_spotlight").notNull().default(false),
  spotlight_bio: text("spotlight_bio"),
  spotlight_achievement: text("spotlight_achievement"),
  spotlight_contribution: text("spotlight_contribution"),
  admin_notes: text("admin_notes"),
  created_at: createdAt(),
  updated_at: updatedAt(),
});

/* ---------------------------------------------------------------- Content */

export const projects = pgTable("projects", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  category: text("category").notNull().default("Education"),
  location: text("location"),
  summary: text("summary"),
  description: text("description"),
  status: text("status").notNull().default("Upcoming"),
  project_date: date("project_date"),
  impact: text("impact"),
  beneficiaries: text("beneficiaries"),
  image_url: text("image_url"),
  gallery: text("gallery")
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  is_featured: boolean("is_featured").notNull().default(false),
  is_published: boolean("is_published").notNull().default(true),
  created_at: createdAt(),
  updated_at: updatedAt(),
});

export const events = pgTable("events", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  category: text("category").notNull().default("Alumni Reunion"),
  event_date: date("event_date"),
  event_time: text("event_time"),
  venue: text("venue"),
  description: text("description"),
  image_url: text("image_url"),
  registration_open: boolean("registration_open").notNull().default(true),
  is_published: boolean("is_published").notNull().default(true),
  created_at: createdAt(),
  updated_at: updatedAt(),
});

export const eventRegistrations = pgTable(
  "event_registrations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    event_id: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    user_id: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    full_name: text("full_name"),
    email: text("email"),
    phone: text("phone"),
    attended: boolean("attended").notNull().default(false),
    created_at: createdAt(),
  },
  (t) => [unique("event_registrations_event_user").on(t.event_id, t.user_id)],
);

export const newsPosts = pgTable("news_posts", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  category: text("category").notNull().default("Alumni News"),
  author: text("author"),
  excerpt: text("excerpt"),
  content: text("content"),
  image_url: text("image_url"),
  published_at: date("published_at"),
  is_published: boolean("is_published").notNull().default(true),
  created_at: createdAt(),
  updated_at: updatedAt(),
});

export const announcements = pgTable("announcements", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  body: text("body"),
  is_published: boolean("is_published").notNull().default(true),
  created_at: createdAt(),
  updated_at: updatedAt(),
});

export const impactStats = pgTable("impact_stats", {
  id: uuid("id").primaryKey().defaultRandom(),
  label: text("label").notNull(),
  value: numeric("value", { mode: "number" }).notNull().default(0),
  prefix: text("prefix"),
  suffix: text("suffix").default("+"),
  sort_order: integer("sort_order").notNull().default(0),
  created_at: createdAt(),
  updated_at: updatedAt(),
});

export const siteContent = pgTable("site_content", {
  key: text("key").primaryKey(),
  label: text("label").notNull(),
  value: text("value"),
  updated_at: updatedAt(),
});

export const volunteerApplications = pgTable("volunteer_applications", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  interest_area: text("interest_area"),
  skills: text("skills"),
  availability: text("availability"),
  message: text("message"),
  created_at: createdAt(),
});

export const contactMessages = pgTable("contact_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  subject: text("subject"),
  message: text("message").notNull(),
  created_at: createdAt(),
});

export const supportPledges = pgTable("support_pledges", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name"),
  email: text("email"),
  phone: text("phone"),
  cause: text("cause").notNull().default("Education"),
  amount: numeric("amount", { mode: "number" }),
  currency: text("currency").notNull().default("NGN"),
  message: text("message"),
  status: text("status").notNull().default("pledged"),
  created_at: createdAt(),
});

export const galleryAlbums = pgTable("gallery_albums", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  description: text("description"),
  cover_url: text("cover_url"),
  created_at: createdAt(),
});

export const galleryImages = pgTable("gallery_images", {
  id: uuid("id").primaryKey().defaultRandom(),
  album_id: uuid("album_id").references(() => galleryAlbums.id, { onDelete: "cascade" }),
  image_url: text("image_url").notNull(),
  caption: text("caption"),
  created_at: createdAt(),
});

/* ------------------------------------------------------------------ Types */

export type MemberRow = typeof members.$inferSelect;
export type ProjectRow = typeof projects.$inferSelect;
export type EventRow = typeof events.$inferSelect;
export type EventRegistrationRow = typeof eventRegistrations.$inferSelect;
export type NewsRow = typeof newsPosts.$inferSelect;
export type AnnouncementRow = typeof announcements.$inferSelect;
export type StatRow = typeof impactStats.$inferSelect;
export type ContentRow = typeof siteContent.$inferSelect;
export type AlbumRow = typeof galleryAlbums.$inferSelect;
export type ImageRow = typeof galleryImages.$inferSelect;
export type VolunteerRow = typeof volunteerApplications.$inferSelect;
export type MessageRow = typeof contactMessages.$inferSelect;
export type PledgeRow = typeof supportPledges.$inferSelect;
export type UserRole = "member" | "admin";
