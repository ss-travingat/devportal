"use client";

import { useSyncExternalStore } from "react";

const QUERY = "(max-width: 47.99rem)";

const subscribe = (changed: () => void) => {
  const media = window.matchMedia?.(QUERY);
  media?.addEventListener("change", changed);
  return () => media?.removeEventListener("change", changed);
};

/** For parts that take a layout, such as Dialog. For anything else use a media query in CSS. */
export function useIsPhone(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia?.(QUERY).matches ?? false,
    () => false,
  );
}
