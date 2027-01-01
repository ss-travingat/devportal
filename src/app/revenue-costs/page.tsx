import type { Metadata } from "next";
import { Suspense } from "react";
import { SimulatorView } from "@/components/simulator/SimulatorView";

export const metadata: Metadata = { title: "Revenue and costs - Devportal" };

export default function RevenueCostsPage() {
  return (
    <Suspense>
      <SimulatorView />
    </Suspense>
  );
}
