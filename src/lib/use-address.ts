"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";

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
 * keeps its own text and only takes the address's when that was changed by something else, such as a link.
 */
export function useSearchText(q: string, change: (q: string) => void): [string, (text: string) => void] {
  const [box, setBox] = useState({ text: q, q, sent: [] as string[] });
  if (box.q !== q) {
    const own = box.sent.lastIndexOf(q);
    setBox(own < 0 ? { text: q, q, sent: [] } : { ...box, q, sent: q === box.text ? [] : box.sent.slice(own + 1) });
  }
  const type = (text: string) => {
    setBox((before) => ({ ...before, text, sent: [...before.sent, text] }));
    change(text);
  };
  return [box.text, type];
}
