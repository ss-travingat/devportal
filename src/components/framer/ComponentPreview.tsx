"use client";

import { Download, RotateCcw } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { Page, PageHeader, ServerNotice, ServerSwitch } from "@/components/ui";
import { Button, TextLink } from "@/design-system";
import type { FramerComponentMeta } from "@/lib/framer-components";
import { APP_URLS } from "@/lib/media-env";
import { changeServer, useServer } from "@/lib/use-server";
import FramerPreview from "./FramerPreview";
import styles from "./preview.module.css";

const never = () => () => {};

/** One component, running. It talks to the chosen server: on production, whatever is sent from it is real. */
export function ComponentPreview({ component }: { component: FramerComponentMeta }) {
  const server = useServer();
  // The server that draws the page can't read the switch: the component only starts in the browser, so it never calls
  // production while the switch says Dev.
  const inBrowser = useSyncExternalStore(never, () => true, () => false);
  const appUrl = APP_URLS[server];
  const host = new URL(appUrl).host;
  const [run, setRun] = useState(0);
  const [resetting, setResetting] = useState(false);

  /** Get Featured remembers who signed in, so without this it can only be tried once. */
  const startOver = async () => {
    setResetting(true);
    await fetch(`${appUrl}/api/auth/logout-user`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: "{}" }).catch(() => {});
    setResetting(false);
    setRun((n) => n + 1);
  };

  return (
    <>
      <div className="ds">
        <Page>
          <div className={styles.back}>
            <TextLink label="Framer components" tone="soft" href="/framer-components" />
          </div>
          <PageHeader
            title={component.title}
            description={component.description}
            actions={
              <>
                <ServerSwitch value={server} onChange={changeServer} />
                {component.hasTestSession && <Button label={resetting ? "Starting over…" : "Start over"} size="sm" variant="secondary" iconStart={<RotateCcw size={16} />} disabled={resetting} onPress={startOver} />}
              </>
            }
          />
          <ServerNotice server={server}>{server === "dev" ? `Sign-ups, applications and emails go to ${host}, with test data only.` : `This talks to ${host}: anything you send here is real. Switch to Dev to try it safely.`}</ServerNotice>
          <div className={styles.download}>
            <TextLink label={`Download ${component.file}`} iconStart={<Download size={16} />} href={`/api/framer-components/${component.slug}/download`} />
          </div>
        </Page>
      </div>
      {/* Outside "ds": the component has to look as it does on the Framer site. */}
      <div className={styles.frame}>
        <div className={styles.preview} data-preview>
          {inBrowser && <FramerPreview key={`${server}-${run}`} slug={component.slug} appUrl={appUrl} />}
        </div>
      </div>
    </>
  );
}
