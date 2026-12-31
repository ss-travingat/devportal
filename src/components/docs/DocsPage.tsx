"use client";

import type { ReactNode } from "react";
import { Page, PageHeader } from "@/components/ui";

/** The page around the list of tech docs and the changelog. */
export function DocsPage({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <div className="ds">
      <Page>
        <PageHeader title={title} description={description} />
        {children}
      </Page>
    </div>
  );
}
