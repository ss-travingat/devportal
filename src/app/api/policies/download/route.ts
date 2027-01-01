import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import type { PolicyAnswer } from "@/components/policies/policies";
import { backendFetch } from "@/lib/backend-client";
import { APP_URLS, MEDIA_ENV_COOKIE, parseMediaEnv } from "@/lib/media-env";

const refuse = (message: string, status: number) => NextResponse.json({ message }, { status });

/**
 * ?document=terms|privacy&version=2026-12-30: that version's saved PDF, as a download. It is on the app's site, and a
 * browser only opens a file of another site, so it goes through here. The address comes from the backend, never from
 * the request.
 */
export async function GET(request: NextRequest) {
  const document = request.nextUrl.searchParams.get("document");
  const version = request.nextUrl.searchParams.get("version");
  if (document !== "terms" && document !== "privacy") return refuse("Unknown document", 400);
  const answer = await backendFetch("/api/internal/devportal/policies", { cache: "no-store" }).catch(() => null);
  if (!answer?.ok) return refuse("The versions couldn't be loaded", 502);
  const saved = ((await answer.json()) as PolicyAnswer)[document].changes.find((change) => change.version === version)?.text_url;
  if (!saved) return refuse("This text isn't saved", 404);
  const app = APP_URLS[parseMediaEnv((await cookies()).get(MEDIA_ENV_COOKIE)?.value)];
  const pdf = await fetch(new URL(saved, app), { cache: "no-store", signal: AbortSignal.timeout(20_000) }).catch(() => null);
  if (!pdf?.ok || !pdf.headers.get("content-type")?.includes("pdf")) return refuse("The PDF couldn't be loaded", 502);
  return new NextResponse(pdf.body, {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="travingat-${document}-${version}.pdf"` },
  });
}
