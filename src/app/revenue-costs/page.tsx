import type { Metadata } from "next";
import { Suspense } from "react";
import { RevenueCosts } from "@/components/simulator/RevenueCosts";

export const metadata: Metadata = { title: "Revenue and costs - Devportal" };

export default function RevenueCostsPage() {
  return (
    <Suspense>
      <RevenueCosts />
    </Suspense>
  );
}
