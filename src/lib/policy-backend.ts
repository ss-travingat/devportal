import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { DOCUMENTS } from "@/components/policies/policies";
import { adminSessionCookie } from "@/lib/admin-session-cookie";
import { backendFetch } from "@/lib/backend-client";

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";
const PATH = "/api/internal/devportal/policies";

/** Who is signed in, asked of the server people sign in on, whatever the Production / Dev switch says. */
async function signedIn(): Promise<{ email: string; is_super_admin: boolean } | null> {
  const name = adminSessionCookie();
  const session = (await cookies()).get(name)?.value;
  if (!session) return null;
  const response = await fetch(`${BACKEND_URL}/api/admin/session`, { headers: { Cookie: `${name}=${session}` }, cache: "no-store", redirect: "manual" });
  const answer = response.ok ? await response.json() : null;
  return answer?.authenticated ? (answer.account ?? null) : null;
}

/** Passes the backend's answer on. One without `versions` comes from a backend that doesn't keep the texts yet. */
async function answerFrom(request: Promise<Response>) {
  const response = await request.catch(() => null);
  if (!response) return NextResponse.json({ message: "The backend can't be reached. Try again." }, { status: 502 });
  const answer = await response.json().catch(() => ({}));
  if (!response.ok) return NextResponse.json({ message: answer.message || `Backend error (${response.status})`, field: answer.field }, { status: response.status });
  if (!answer.terms?.versions) return NextResponse.json({ message: "This server doesn't have the texts yet." }, { status: 404 });
  return NextResponse.json(answer);
}

export const readPolicies = () => answerFrom(backendFetch(PATH, { cache: "no-store" }));

/**
 * Saves or publishes a draft. Production checks the person's own session again. Dev never gets that session, so this is
 * the only check there: devportal tells it who it was.
 */
export async function changePolicy(request: Request, document: string, action: "draft" | "publish") {
  if (!DOCUMENTS.some(({ id }) => id === document)) return NextResponse.json({ message: "There is no such document." }, { status: 404 });
  const account = await signedIn().catch(() => null);
  if (!account) return NextResponse.json({ message: "Sign in again to do this." }, { status: 401 });
  if (action === "publish" && account.is_super_admin !== true) return NextResponse.json({ message: "Only a super admin can publish." }, { status: 403 });
  return answerFrom(
    backendFetch(`${PATH}/${document}/${action}`, {
      method: action === "draft" ? "PUT" : "POST",
      headers: { "Content-Type": "application/json", "X-Devportal-User": account.email },
      body: await request.text(),
    }),
  );
}
