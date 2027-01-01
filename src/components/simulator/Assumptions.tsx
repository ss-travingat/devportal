"use client";

import type { ReactNode } from "react";
import { Switch } from "@/components/ui";
import { Text } from "@/design-system";
import type { Key } from "./inputs";
import { NumberRow } from "./NumberRow";
import type { ScenarioState } from "./useScenario";
import styles from "./simulator.module.css";

const MAIN: [string, Key[]][] = [
  ["People", ["free", "monthly", "yearly"]],
  ["Nomad plan", ["monthPrice", "yearPrice"]],
  ["Photos and videos", ["freePhotos", "paidPhotos", "videos"]],
];
const MORE: [string, Key[]][] = [
  ["How fast we grow", ["growth", "upgrades", "leavers"]],
  ["How people use Travingat", ["active", "views", "fresh", "emails", "played"]],
  ["File sizes", ["photoKB", "videoMB"]],
  ["Our bills", ["base", "fee", "moderated", "photoCheck", "storage", "appPrice", "mediaPrice"]],
  ["What we can handle today", ["emailLimit", "checkLimit", "appCapacity", "speed"]],
];

/** The eight numbers that matter most, and the rest folded away. */
export function Assumptions({ scenario, rate, fromServices, servicesNote }: { scenario: ScenarioState; rate?: number; /** The monthly services cost is the real one. */ fromServices: boolean; servicesNote: string }) {
  const { values, change } = scenario;
  const row = (key: Key) =>
    key === "moderated" ? (
      <Switch key={key} label="Check every new photo for nudity" hint="Amazon does this for us." checked={!!values.moderated} onChange={(on) => change({ moderated: Number(on) })} />
    ) : (
      <NumberRow key={key} name={key} scenario={scenario} rate={rate} fromServices={key === "base" && fromServices} />
    );
  return (
    <section aria-label="Your numbers" className={styles.panel}>
      <div>
        <Text as="h2" variant="h7">
          Your numbers
        </Text>
        <Text variant="text-sm" color="color-white-400">
          Change these and watch the results.
        </Text>
      </div>
      {MAIN.map(([title, keys]) => (
        <div key={title} role="group" aria-label={title} className={styles.group}>
          <Heading>{title}</Heading>
          {keys.map(row)}
        </div>
      ))}
      <div className={styles.group}>
        <Heading>More numbers</Heading>
        <Text variant="text-xs" color="color-white-400">
          You can leave these as they are.
        </Text>
        {MORE.map(([title, keys]) => (
          <details key={title} className={styles.fold}>
            <summary>{title}</summary>
            <div>
              {keys.map(row)}
              {keys.includes("base") && servicesNote && (
                <Text variant="text-xs" color="color-white-400">
                  {servicesNote}
                </Text>
              )}
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}

const Heading = ({ children }: { children: ReactNode }) => (
  <Text as="h3" variant="text-sm" weight="semibold">
    {children}
  </Text>
);
