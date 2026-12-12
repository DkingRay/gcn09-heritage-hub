import { useQuery } from "@tanstack/react-query";
import { authClient, type AuthUser } from "@/lib/auth-client";
import { getMe } from "@/server/member.functions";

/** The signed-in user (or null). Updates automatically on sign-in and sign-out. */
export function useSession() {
  const { data, isPending } = authClient.useSession();
  const user = (data?.user ?? null) as AuthUser | null;
  return { session: data ?? null, user, loading: isPending };
}

/** True when the signed-in user has the admin role. */
export function useIsAdmin() {
  const { user, loading } = useSession();
  return { data: user?.role === "admin", isLoading: loading };
}

/** The signed-in member's own record (photo_url is already a viewable address). */
export function useMyMember(userId?: string | null) {
  return useQuery({
    queryKey: ["my-member", userId],
    enabled: !!userId,
    queryFn: async () => (await getMe())?.member ?? null,
  });
}
