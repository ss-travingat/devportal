import type { Metadata } from "next";
import { Suspense } from "react";
import { AssetUploads } from "@/components/uploads/AssetUploads";

export const metadata: Metadata = { title: "Asset uploads - Devportal" };

export default function AssetUploadsPage() {
  return (
    <Suspense>
      <AssetUploads />
    </Suspense>
  );
}
