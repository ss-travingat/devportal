"use client";

import { useQuery } from "@tanstack/react-query";
import type { PolicyAnswer } from "./policies";

/** The chosen server doesn't have the versions yet: it needs its next release. */
export class NotReleased extends Error {}

export const usePolicies = () =>
  useQuery({
    queryKey: ["policies"],
    queryFn: async (): Promise<PolicyAnswer> => {
      const response = await fetch("/api/policies", { cache: "no-store" });
      if (response.status === 404) throw new NotReleased();
      const answer = response.ok ? await response.json() : null;
      if (!answer?.terms) throw new Error(`The versions couldn't be loaded (${response.status})`);
      return answer;
    },
    retry: (times, error) => !(error instanceof NotReleased) && times < 1,
  });
