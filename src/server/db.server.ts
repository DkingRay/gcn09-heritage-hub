// Server-only database connection to Neon. Never import this from browser code:
// inside server functions, load it with `await import("@/server/db.server")`.
import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";

function createDb() {
  const url = process.env["DATABASE_URL"];
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Add your Neon connection string to .env (locally) or to the Vercel project settings.",
    );
  }
  return drizzle({ client: new Pool({ connectionString: url }), schema });
}

let _db: ReturnType<typeof createDb> | undefined;

export function getDb() {
  _db ??= createDb();
  return _db;
}

export { schema };
