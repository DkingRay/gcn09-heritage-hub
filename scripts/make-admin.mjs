// Gives an existing account admin access.
// Usage: npm run make-admin -- someone@example.com
// The person must have registered first. Uses DATABASE_URL from .env.
import "dotenv/config";
import { neon } from "@neondatabase/serverless";

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error("Usage: npm run make-admin -- someone@example.com");
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set in .env");
  process.exit(1);
}

const sql = neon(process.env.DATABASE_URL);
const rows = await sql`UPDATE "user" SET role = 'admin', updated_at = now() WHERE lower(email) = ${email} RETURNING email`;
if (rows.length === 0) {
  console.error(`No account found for ${email}. Register on the site first.`);
  process.exit(1);
}
await sql`UPDATE members SET status = 'active' WHERE lower(email) = ${email}`;
console.log(`${rows[0].email} is now an admin.`);
