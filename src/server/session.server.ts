// Who is making this request? Server-only helpers for server functions and API routes.
import { getRequest } from "@tanstack/react-start/server";
import { getAuth } from "./auth.server";

export type SessionUser = { id: string; email: string; name: string; role: string };

export async function getSessionUser(headers?: Headers): Promise<SessionUser | null> {
  const session = await getAuth().api.getSession({ headers: headers ?? getRequest().headers });
  if (!session) return null;
  const { id, email, name, role } = session.user as typeof session.user & { role?: string };
  return { id, email, name, role: role ?? "member" };
}

export async function requireUser(headers?: Headers): Promise<SessionUser> {
  const user = await getSessionUser(headers);
  if (!user) throw new Error("Please sign in to continue.");
  return user;
}

export async function requireAdmin(headers?: Headers): Promise<SessionUser> {
  const user = await getSessionUser(headers);
  if (!user || user.role !== "admin") throw new Error("Unauthorized");
  return user;
}
