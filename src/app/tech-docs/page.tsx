import type { Metadata } from "next";
import { Suspense } from "react";
import { DocsIndex } from "@/components/docs/DocsIndex";
import { DocsPage } from "@/components/docs/DocsPage";
import { docMeta, loadDocs } from "@/lib/docs";

export const metadata: Metadata = { title: "Tech docs - Devportal" };

export default function TechDocsPage() {
  return (
    <DocsPage title="Tech docs" description="How Travingat is built and how to run it: architecture, data, products and the runbook.">
      <Suspense>
        <DocsIndex docs={loadDocs().map(docMeta)} />
      </Suspense>
    </DocsPage>
  );
}
