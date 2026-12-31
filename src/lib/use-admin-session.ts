"use client";

import { useQuery } from "@tanstack/react-query";

export interface AdminSessionInfo {
  authenticated: boolean;
  account?: { email: string; name: string; is_super_admin: boolean };
}

/** Who is signed in. */
export function useAdminSession() {
  return useQuery<AdminSessionInfo>({
    queryKey: ["admin-session"],
    queryFn: async () => {
      const response = await fetch("/api/admin/session", { cache: "no-store" });
      if (!response.ok) throw new Error(`Session check failed (${response.status})`);
      return response.json();
    },
    staleTime: 5 * 60 * 1000,
  });
}
