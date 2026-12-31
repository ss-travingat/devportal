"use client";

import { EmptyState, Page } from "@/components/ui";
import { TextLink } from "@/design-system";

/** For an address that doesn't exist, and a document, release or component that was removed. */
export default function NotFound() {
  return (
    <div className="ds">
      <Page>
        <EmptyState title="This page doesn't exist" action={<TextLink label="Go to Home" href="/" tone="plain" underline="always" />}>
          It may have been moved or removed. Check the address, or pick a page from the menu.
        </EmptyState>
      </Page>
    </div>
  );
}
