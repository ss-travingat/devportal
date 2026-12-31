"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * Search, filters and page of a list, kept in the address (?q=…&page=…), so any view can be linked to. Without a request:
 * for lists the page already has in full. The part that uses it needs a <Suspense> around it.
 */
export function useAddress() {
  const params = useSearchParams();
  /** "" takes something out of the address. A new search or filter starts at page 1. */
  const change = (changes: Record<string, string>) => {
    const next = new URLSearchParams(window.location.search);
    if (!("page" in changes)) next.delete("page");
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const query = next.toString();
    window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
  };
  return { params, change };
}

/**
 * The text in a search box whose value is kept in the address. The address follows a moment after each key, so the box
 * keeps its own text while the address catches up, and takes the address's when something else changed it, such as a link.
 *
 * Nothing is set while drawing: React may throw that drawing away but still build on what it set, and letters got lost.
 */
export function useSearchText(q: string, change: (q: string) => void): [string, (text: string) => void] {
  // behind: what the address may still say while it catches up.
  const [typed, setTyped] = useState({ text: q, behind: [q] });
  const text = typed.behind.includes(q) ? typed.text : q;
  useEffect(() => {
    // It has caught up. From now on any other value comes from somewhere else.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- draws nothing new: the text is the same
    setTyped((now) => (now.text === q && now.behind.length > 1 ? { text: q, behind: [q] } : now));
  }, [q]);
  const type = (next: string) => {
    setTyped((now) => ({ text: next, behind: [...(now.behind.includes(q) ? now.behind : [q]), next] }));
    change(next);
  };
  return [text, type];
}
