import type { Metadata } from "next";
import { Suspense } from "react";
import { PoliciesView } from "@/components/policies/PoliciesView";

export const metadata: Metadata = { title: "Terms and privacy - Devportal" };

export default function PoliciesPage() {
  return (
    <Suspense>
      <PoliciesView />
    </Suspense>
  );
}
