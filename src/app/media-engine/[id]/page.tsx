import type { Metadata } from "next";
import { Suspense } from "react";
import { FileView } from "@/components/media-engine/FileView";

export const metadata: Metadata = { title: "File - Media engine - Devportal" };

async function File({ params }: { params: Promise<{ id: string }> }) {
  return <FileView id={decodeURIComponent((await params).id)} />;
}

export default function FilePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense>
      <File params={params} />
    </Suspense>
  );
}
