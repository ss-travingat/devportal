import type { Metadata } from "next";
import { Suspense } from "react";
import { ChangelogIndex } from "@/components/changelog/ChangelogIndex";
import { DocsPage } from "@/components/docs/DocsPage";
import { loadChangelog } from "@/lib/changelog";

export const metadata: Metadata = { title: "Changelog - Devportal" };

export default function ChangelogPage() {
  return (
    <DocsPage title="Changelog" description="What reached production in the app, admin and the API. Unreleased changes are on the dev server only.">
      <Suspense>
        <ChangelogIndex {...loadChangelog()} />
      </Suspense>
    </DocsPage>
  );
}
