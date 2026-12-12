// Server functions for member accounts: registration and the signed-in member's own data.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const text = (max = 200) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));

export const registrationSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address").max(255),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72, "Password must be 72 characters or fewer"),
  first_name: z.string().trim().min(1, "First name is required").max(100),
  last_name: z.string().trim().min(1, "Last name is required").max(100),
  middle_name: text(100),
  preferred_name: text(100),
  gender: text(30),
  date_of_birth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .nullable()
    .or(z.literal("").transform(() => null))
    .transform((v) => v || null),
  phone: text(30),
  whatsapp: text(30),
  address: text(300),
  city: text(100),
  state: text(100),
  country: text(100),
  house: text(100),
  class_department: text(100),
  year_joined: text(10),
  graduation_year: text(10),
  student_id: text(50),
  school_notes: text(1000),
  employment_type: text(60),
  profession: text(),
  job_title: text(),
  organisation: text(),
  industry: text(),
  business_name: text(),
  business_website: text(300),
  linkedin: text(300),
  professional_location: text(),
  emergency_contact_name: text(),
  emergency_contact_relationship: text(60),
  emergency_contact_phone: text(30),
  interests: z.array(z.string().trim().max(100)).max(30).default([]),
  skills: z.array(z.string().trim().max(100)).max(50).default([]),
  other_interest: text(300),
});

export type RegistrationInput = z.input<typeof registrationSchema>;

/**
 * Creates the login and the membership record together, then signs the new
 * member in. Status always starts as "pending"; only an admin can change it.
 */
export const registerMember = createServerFn({ method: "POST" })
  .validator(registrationSchema)
  .handler(async ({ data }) => {
    const [{ getAuth }, { getDb, schema }, { eq }, { getRequest }] = await Promise.all([
      import("./auth.server"),
      import("./db.server"),
      import("drizzle-orm"),
      import("@tanstack/react-start/server"),
    ]);
    const db = getDb();
    const { email, password, ...profile } = data;

    const [existing] = await db
      .select({ id: schema.user.id })
      .from(schema.user)
      .where(eq(schema.user.email, email))
      .limit(1);
    if (existing) {
      throw new Error("An account with this email already exists. Please sign in instead.");
    }

    const result = await getAuth().api.signUpEmail({
      body: { email, password, name: `${profile.first_name} ${profile.last_name}` },
      headers: getRequest().headers,
    });
    const userId = result.user.id;

    try {
      const [member] = await db
        .insert(schema.members)
        .values({ ...profile, user_id: userId, email, set_year: "2009" })
        .returning({ id: schema.members.id, membership_id: schema.members.membership_id });
      if (!member) throw new Error("Membership record was not created.");
      return { memberId: member.id, membershipId: member.membership_id };
    } catch (error) {
      // Don't leave a login behind without its membership record.
      await db.delete(schema.user).where(eq(schema.user.id, userId));
      console.error(error);
      throw new Error("We couldn't save your registration. Please try again.");
    }
  });

/** The signed-in person and their membership record, or null when signed out. */
export const getMe = createServerFn({ method: "GET" }).handler(async () => {
  const [{ getSessionUser }, { getDb, schema }, { eq }] = await Promise.all([
    import("./session.server"),
    import("./db.server"),
    import("drizzle-orm"),
  ]);
  const user = await getSessionUser();
  if (!user) return null;
  const [member] = await getDb()
    .select()
    .from(schema.members)
    .where(eq(schema.members.user_id, user.id))
    .limit(1);
  return {
    user,
    member: member
      ? {
          ...member,
          admin_notes: null,
          photo_url: member.photo_url
            ? `/api/photos/${member.id}?v=${encodeURIComponent(member.updated_at)}`
            : null,
        }
      : null,
  };
});
