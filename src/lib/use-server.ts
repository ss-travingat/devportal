"use client";

import { useSyncExternalStore } from "react";
import { MEDIA_ENV_COOKIE, parseMediaEnv, type MediaEnv } from "@/lib/media-env";

const read = (): MediaEnv => parseMediaEnv(document.cookie.match(new RegExp(`(?:^|; )${MEDIA_ENV_COOKIE}=([^;]*)`))?.[1]);
const never = () => () => {};

/** The server the media pages and the Framer previews use. It only changes through `changeServer`, which reloads the page. */
export const useServer = () => useSyncExternalStore(never, read, (): MediaEnv => "prod");

export function changeServer(server: MediaEnv) {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${MEDIA_ENV_COOKIE}=${server}; Path=/; Max-Age=${60 * 60 * 24 * 30}; SameSite=Lax${secure}`;
  // Every list and number belongs to the other server now, and so does an open file or a page number. The tab stays.
  const tab = new URLSearchParams(window.location.search).get("tab");
  window.location.assign(window.location.pathname + (tab ? `?tab=${encodeURIComponent(tab)}` : ""));
}

/** In a sentence: "Delete all failed jobs on production?" */
export const serverName = (server: MediaEnv) => (server === "dev" ? "the dev server" : "production");
