import type { Metadata } from "next";
import { Suspense } from "react";
import { ServicesView } from "@/components/services/ServicesView";

export const metadata: Metadata = { title: "Services - Devportal" };

export default function ServicesPage() {
  return (
    <Suspense>
      <ServicesView />
    </Suspense>
  );
}
