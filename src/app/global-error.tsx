"use client";

import { useEffect } from "react";
import { inter, interDisplay } from "@/assets/fonts/inter";
import { Button, Logo, Text } from "@/design-system";
// It replaces the whole page, layout.tsx included, so it brings its own styles.
import "./globals.css";
import "@/design-system/theme.scoped.css";
import "@/components/ui/ds.css";
import styles from "./global-error.module.css";

/** Shown when the app itself fails to load, such as when layout.tsx crashes. A page that crashes shows error.tsx instead. */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    console.error("[App error]:", error);
  }, [error]);

  return (
    <html lang="en" className={`${inter.variable} ${interDisplay.variable}`}>
      <head>
        <title>Devportal</title>
      </head>
      <body>
        <main className={`ds ${styles.page}`} role="alert">
          <Logo kind="wordmark" />
          <div className={styles.words}>
            <Text variant="h5" as="h1" align="center">
              Devportal couldn&apos;t load
            </Text>
            <Text variant="text-sm" color="color-white-400" align="center">
              Reload the page. If it happens again, wait a few minutes and try once more.
            </Text>
            {error.digest && (
              <Text variant="text-xs" color="color-white-500" align="center">
                {`Error code: ${error.digest}`}
              </Text>
            )}
          </div>
          <Button label="Reload" size="md" onPress={() => window.location.reload()} />
        </main>
      </body>
    </html>
  );
}
