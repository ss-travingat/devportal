import type { Metadata } from "next";
import { PoliciesView } from "@/components/policies/PoliciesView";

export const metadata: Metadata = { title: "Terms and privacy - Devportal" };

export default function PoliciesPage() {
  return <PoliciesView />;
}
