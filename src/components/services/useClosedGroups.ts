"use client";

import { useState } from "react";

const KEY = "devportal_service_payments_closed_groups";

function read(): string[] {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter((name) => typeof name === "string") : [];
  } catch {
    // Storage can be blocked or hold anything. Then every group is open.
    return [];
  }
}

/** The groups someone has closed, kept in their browser. */
export function useClosedGroups(): [string[], (names: string[]) => void] {
  const [closed, setClosed] = useState(read);
  return [
    closed,
    (names) => {
      setClosed(names);
      try {
        window.localStorage.setItem(KEY, JSON.stringify(names));
      } catch {
        // Not kept, but it still works.
      }
    },
  ];
}
