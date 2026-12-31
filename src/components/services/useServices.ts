"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Subscription, SubscriptionFormData } from "@/types/subscription";

const KEY = ["services"];

/** What the backend refused, by field. */
export class SaveError extends Error {
  constructor(
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

async function send(method: string, url: string, body?: unknown) {
  const response = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined }).catch(() => null);
  if (!response) throw new SaveError("Devportal can't be reached. Check your connection and try again.");
  const answer = await response.json().catch(() => ({}));
  if (response.ok) return answer;
  const fields = Object.fromEntries(Object.entries(answer.errors ?? {}).map(([field, problem]) => [field, String(problem)]));
  throw new SaveError(Object.values(fields)[0] || answer.message || `That didn't work (${response.status}).`, fields);
}

export function useServices() {
  const client = useQueryClient();
  const services = useQuery({
    queryKey: KEY,
    queryFn: async (): Promise<Subscription[]> => {
      const response = await fetch("/api/subscriptions", { cache: "no-store" });
      const all = response.ok ? await response.json() : null;
      if (!Array.isArray(all)) throw new Error(`The services couldn't be loaded (${response.status})`);
      return all;
    },
    staleTime: 0,
  });
  const rate = useQuery({
    queryKey: ["fx"],
    queryFn: async (): Promise<number> => {
      const response = await fetch("/api/fx");
      const value = response.ok ? (await response.json()).USD_TO_INR : 0;
      if (!(value > 0)) throw new Error("The exchange rate couldn't be loaded");
      return value;
    },
  });

  const update = async (change: (all: Subscription[]) => Subscription[]) => {
    // A list that is on its way would put the old one back.
    await client.cancelQueries({ queryKey: KEY });
    client.setQueryData<Subscription[]>(KEY, (all) => change(all ?? []));
  };
  const save = async (data: SubscriptionFormData, id?: string): Promise<Subscription> => {
    const { subscription } = await send(id ? "PUT" : "POST", "/api/subscriptions", id ? { id, ...data } : data);
    if (!subscription) throw new SaveError("The backend didn't confirm that it was saved. Reload the page to check.");
    await update((all) => (id ? all.map((one) => (one.id === id ? subscription : one)) : [subscription, ...all]));
    return subscription;
  };
  const remove = async (id: string) => {
    await send("DELETE", `/api/subscriptions?id=${encodeURIComponent(id)}`);
    await update((all) => all.filter((one) => one.id !== id));
  };
  return { services, rate, save, remove };
}
