"use client";

import { useEffect } from "react";
import { EmptyState, Page } from "@/components/ui";
import { Button } from "@/design-system";
import styles from "./home.module.css";

/** Shown in place of a page that crashed. The sidebar stays, so the other pages are still in reach. */
export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[Page error]:", error);
  }, [error]);

  return (
    <div className="ds" role="alert">
      <Page>
        <EmptyState title="This page stopped working" action={<Button label="Try again" size="sm" variant="secondary" onPress={reset} />}>
          Try again, or open another page.
          {error.message && <span className={styles.detail}>{error.message}</span>}
        </EmptyState>
      </Page>
    </div>
  );
}
