"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { DraftChanges, Policies, PolicyId } from "./policies";

const KEY = ["policies"];

/** Refused, and which field to correct. */
export class PolicyError extends Error {
  constructor(
    message: string,
    readonly field = "",
  ) {
    super(message);
  }
}

/** The chosen server runs a backend from before the texts were kept there. */
export class NotThereYet extends Error {}

export function usePolicies() {
  const client = useQueryClient();
  const policies = useQuery({
    queryKey: KEY,
    queryFn: async (): Promise<Policies> => {
      const response = await fetch("/api/policies", { cache: "no-store" });
      if (response.status === 404) throw new NotThereYet();
      if (!response.ok) throw new Error(`The versions couldn't be loaded (${response.status})`);
      return response.json();
    },
    retry: (times, error) => times < 1 && !(error instanceof NotThereYet),
  });

  const send = async (method: string, url: string, body: unknown) => {
    const response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    if (!response) throw new PolicyError("Devportal can't be reached. Check your connection and try again.");
    const answer = await response.json().catch(() => ({}));
    if (!response.ok) throw new PolicyError(answer.message || `That didn't work (${response.status}).`, answer.field);
    // A list that is on its way would put the old one back.
    await client.cancelQueries({ queryKey: KEY });
    client.setQueryData<Policies>(KEY, answer);
  };
  return {
    policies,
    /** `updatedAt`: the draft the person was looking at, or null without one. Someone else's newer draft is never overwritten. */
    saveDraft: (id: PolicyId, changes: DraftChanges, updatedAt: string | null) => send("PUT", `/api/policies/${id}/draft`, { ...changes, updated_at: updatedAt }),
    publish: (id: PolicyId, startsOn: string, updatedAt: string) => send("POST", `/api/policies/${id}/publish`, { starts_on: startsOn, updated_at: updatedAt }),
  };
}
