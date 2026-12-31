"use client";

import { FlaskConical, Server } from "lucide-react";
import { useId, type ReactNode } from "react";
import { Text } from "@/design-system";
import type { MediaEnv } from "@/lib/media-env";
import styles from "./ServerSwitch.module.css";

const SERVERS: { id: MediaEnv; label: string; says: string }[] = [
  { id: "prod", label: "Production", says: "Changes here affect the live site." },
  { id: "dev", label: "Dev", says: "Test data only. Nothing here touches the live site." },
];

/** Chooses which server a page shows and changes. */
export function ServerSwitch({ value, onChange }: { value: MediaEnv; onChange: (server: MediaEnv) => void }) {
  const name = useId();
  return (
    <fieldset className={styles.switch}>
      <legend className="sr-only">Server</legend>
      {SERVERS.map((server) => (
        <label key={server.id} className={styles.option}>
          <input type="radio" name={name} checked={server.id === value} onChange={() => onChange(server.id)} className={styles.native} />
          {server.label}
        </label>
      ))}
    </fieldset>
  );
}

/** Says which server the page is on. On every page that can change files, for production too: mistakes cost more there. */
export function ServerNotice({ server, children }: { server: MediaEnv; /** Instead of the usual sentence. */ children?: ReactNode }) {
  const { label, says } = SERVERS.find(({ id }) => id === server)!;
  const Icon = server === "dev" ? FlaskConical : Server;
  return (
    <div className={`${styles.notice} ${styles[server]}`}>
      <Icon size={16} aria-hidden />
      <Text variant="text-sm" color="color-white-200">
        <strong>{label} server.</strong> {children ?? says}
      </Text>
    </div>
  );
}
