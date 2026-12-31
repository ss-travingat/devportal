"use client";

import { useRouter, useSearchParams } from "next/navigation";

/**
 * Keeps a list's filter and page in the address (?status=…&page=…), so links, reloads and Back land on the same rows.
 * The page that uses it needs a <Suspense> around it.
 */
export function useListAddress<Status extends string>(statuses: readonly Status[], first: Status) {
  const params = useSearchParams();
  const router = useRouter();
  const asked = params.get("status") as Status;
  const status = statuses.includes(asked) ? asked : first;
  const page = Math.max(1, Math.floor(Number(params.get("page"))) || 1);

  const go = (next: { status?: Status; page?: number }) => {
    const to = { status, page: 1, ...next };
    const query = new URLSearchParams();
    if (to.status !== first) query.set("status", to.status);
    if (to.page > 1) query.set("page", String(to.page));
    router.replace(`?${query}`, { scroll: false });
  };
  return { status, page, setStatus: (to: Status) => go({ status: to }), setPage: (to: number) => go({ page: to }) };
}
