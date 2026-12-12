import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  adminDelete,
  adminInsert,
  adminList,
  adminOverview,
  adminUpdate,
  type AdminTable,
} from "@/server/admin.functions";

export type { AdminTable };
export type {
  MemberRow,
  EventRow,
  NewsRow,
  ProjectRow,
  AnnouncementRow,
  StatRow,
} from "@/server/schema";

/** Admin list of any managed table. The server checks the admin role. */
export function useAdminList<T = Record<string, unknown>>(
  table: AdminTable,
  orderColumn = "created_at",
  ascending = false,
) {
  return useQuery({
    queryKey: ["admin", table, orderColumn, ascending],
    queryFn: async () =>
      (await adminList({ data: { table, order: orderColumn, ascending } })) as T[],
  });
}

function invalidate(qc: ReturnType<typeof useQueryClient>, table: AdminTable) {
  void qc.invalidateQueries({ queryKey: ["admin", table] });
  void qc.invalidateQueries({ queryKey: ["projects"] });
  void qc.invalidateQueries({ queryKey: ["events"] });
  void qc.invalidateQueries({ queryKey: ["news"] });
  void qc.invalidateQueries({ queryKey: ["impact-stats"] });
  void qc.invalidateQueries({ queryKey: ["spotlights"] });
  void qc.invalidateQueries({ queryKey: ["gallery"] });
}

/** The row's id is its primary key: "id", or "key" for site_content. */
export function useAdminUpdate(table: AdminTable) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, values }: { id: string; values: Record<string, unknown> }) =>
      adminUpdate({ data: { table, id, values } }),
    onSuccess: () => {
      invalidate(qc, table);
      toast.success("Saved.");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useAdminInsert(table: AdminTable) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (values: Record<string, unknown>) => adminInsert({ data: { table, values } }),
    onSuccess: () => {
      invalidate(qc, table);
      toast.success("Created.");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useAdminDelete(table: AdminTable) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => adminDelete({ data: { table, id } }),
    onSuccess: () => {
      invalidate(qc, table);
      toast.success("Deleted.");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useAdminOverview() {
  return useQuery({
    queryKey: ["admin", "overview"],
    queryFn: () => adminOverview(),
  });
}

export function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}
