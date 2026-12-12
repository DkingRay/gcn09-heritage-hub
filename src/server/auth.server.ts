// Better Auth: member and admin accounts, stored in the Neon database.
// Server-only. The browser talks to it through /api/auth/* (see src/routes/api/auth/$.ts).
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { getDb, schema } from "./db.server";
import { escapeHtml, sendEmail } from "./email.server";

const env = (name: string) => process.env[name] || undefined;

function siteUrl() {
  // Preview deployments use their own address, so links in emails point back to them.
  if (env("VERCEL_ENV") === "preview") {
    const host = env("VERCEL_BRANCH_URL") ?? env("VERCEL_URL");
    if (host) return `https://${host}`;
  }
  const configured = env("BETTER_AUTH_URL");
  if (configured) return configured;
  const production = env("VERCEL_PROJECT_PRODUCTION_URL");
  if (production) return `https://${production}`;
  return "http://localhost:3000";
}

/** Every address this deployment can be opened at on Vercel. */
function vercelOrigins() {
  return ["VERCEL_URL", "VERCEL_BRANCH_URL", "VERCEL_PROJECT_PRODUCTION_URL"]
    .map(env)
    .filter((host): host is string => !!host)
    .map((host) => `https://${host}`);
}

function createAuth() {
  return betterAuth({
    baseURL: siteUrl(),
    secret: env("BETTER_AUTH_SECRET"),
    trustedOrigins: vercelOrigins(),
    database: drizzleAdapter(getDb(), {
      provider: "pg",
      schema: {
        user: schema.user,
        session: schema.session,
        account: schema.account,
        verification: schema.verification,
      },
    }),
    user: {
      additionalFields: {
        // input: false means a sign-up or profile update can never set it.
        role: { type: "string", required: false, defaultValue: "member", input: false },
      },
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 72,
      revokeSessionsOnPasswordReset: true,
      async sendResetPassword({ user, url }) {
        await sendEmail({
          to: user.email,
          subject: "Reset your GCN 09 Set Alumni password",
          text: `Hello ${user.name},\n\nUse this link to choose a new password. It expires in one hour.\n\n${url}\n\nIf you didn't ask for this, you can ignore this email.`,
          html: `<p>Hello ${escapeHtml(user.name)},</p><p>Use this link to choose a new password. It expires in one hour.</p><p><a href="${escapeHtml(url)}">Reset my password</a></p><p>If you didn't ask for this, you can ignore this email.</p>`,
        });
      },
    },
    // Accounts are created only by registerMember (src/server/member.functions.ts),
    // which also saves the membership record. Block the bare sign-up web endpoint.
    disabledPaths: ["/sign-up/email"],
    plugins: [tanstackStartCookies()],
  });
}

let _auth: ReturnType<typeof createAuth> | undefined;

export function getAuth() {
  _auth ??= createAuth();
  return _auth;
}

export type Auth = ReturnType<typeof createAuth>;
