// Browser side of Better Auth: sign in, sign out, session, password reset.
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient();

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  role?: string | null;
};
