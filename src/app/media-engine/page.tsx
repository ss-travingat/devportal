import type { Metadata } from "next";
import { Suspense } from "react";
import { MediaEngineView } from "@/components/media-engine/MediaEngineView";

export const metadata: Metadata = { title: "Media engine - Devportal" };

export default function MediaEnginePage() {
  return (
    <Suspense>
      <MediaEngineView />
    </Suspense>
  );
}
