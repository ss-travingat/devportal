import { changePolicy } from "@/lib/policy-backend";

/** Super admins only. */
export async function POST(request: Request, { params }: { params: Promise<{ document: string }> }) {
  return changePolicy(request, (await params).document, "publish");
}
