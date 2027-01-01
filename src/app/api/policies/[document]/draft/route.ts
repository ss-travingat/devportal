import { changePolicy } from "@/lib/policy-backend";

export async function PUT(request: Request, { params }: { params: Promise<{ document: string }> }) {
  return changePolicy(request, (await params).document, "draft");
}
