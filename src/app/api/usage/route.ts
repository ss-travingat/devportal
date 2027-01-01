import { NextResponse } from "next/server";
import { backendFetch } from "@/lib/backend-client";

/** How many users, photos and files we have today, for Revenue and costs. Always production. */
export async function GET() {
  const response = await backendFetch("/api/internal/devportal/usage", { cache: "no-store" }).catch(() => null);
  if (!response) return NextResponse.json({ message: "The backend can't be reached" }, { status: 502 });
  if (!response.ok) return NextResponse.json({ message: `Backend error (${response.status})` }, { status: response.status });
  return NextResponse.json(await response.json());
}
