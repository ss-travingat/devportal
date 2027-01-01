import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { PolicyAnswer, TextCheck } from "@/components/policies/policies";
import { backendFetch } from "@/lib/backend-client";
import { APP_URLS, MEDIA_ENV_COOKIE, parseMediaEnv } from "@/lib/media-env";

/** What is really behind an address. "unknown" when the site didn't answer clearly. */
async function check(url: string, kind: "page" | "pdf"): Promise<TextCheck> {
  const response = await fetch(url, { method: "HEAD", redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(5_000) }).catch(() => null);
  if (response?.status === 401) return "locked";
  if (response?.status === 404) return "missing";
  if (!response?.ok) return "unknown";
  // A page in place of the PDF means the file isn't there.
  return kind === "pdf" && !response.headers.get("content-type")?.includes("pdf") ? "missing" : "ok";
}

/** Every version of the Terms and the Privacy policy, and whether their texts can really be opened. */
export async function GET() {
  const response = await backendFetch("/api/internal/devportal/policies", { cache: "no-store" }).catch(() => null);
  if (!response) return NextResponse.json({ message: "The backend can't be reached" }, { status: 502 });
  if (!response.ok) return NextResponse.json({ message: `Backend error (${response.status})` }, { status: response.status });
  const answer: PolicyAnswer = await response.json();
  // A saved text is a file of the app on the same server.
  const app = APP_URLS[parseMediaEnv((await cookies()).get(MEDIA_ENV_COOKIE)?.value)];
  await Promise.all(
    [answer.terms, answer.privacy].flatMap((document) => [
      check(document.url, "page").then((page) => void (document.page = page)),
      ...document.changes
        .filter((change) => change.text_url)
        .map(async (change) => {
          change.text_url = new URL(change.text_url, app).href;
          change.text = await check(change.text_url, "pdf");
        }),
    ]),
  );
  return NextResponse.json(answer);
}
