"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useRef } from "react";
import { FilterTabs } from "@/components/ui";
import { toAddress, type Values } from "./inputs";
import { LiveView } from "./LiveView";
import { SimulatorView } from "./SimulatorView";

/** One page, two ways to look: try out numbers, or see today's. Which one is in the address. */
export function RevenueCosts() {
  const params = useSearchParams();
  const path = usePathname();
  const router = useRouter();
  // The scenario someone was working on, for when they come back from Live data.
  const scenario = useRef("");
  const live = params.get("view") === "live";

  const open = (next: URLSearchParams) => {
    // The currency stays as it is.
    if (new URLSearchParams(window.location.search).get("currency") === "INR") next.set("currency", "INR");
    else next.delete("currency");
    router.push(next.size ? `${path}?${next}` : path, { scroll: false });
  };
  const tabs = (
    <FilterTabs
      label="What to show"
      tabs={[
        { id: "simulator", label: "Simulator" },
        { id: "live", label: "Live data" },
      ]}
      value={live ? "live" : "simulator"}
      onChange={(to) => {
        if ((to === "live") === live) return;
        if (to === "live") scenario.current = window.location.search;
        open(new URLSearchParams(to === "live" ? { view: "live" } : scenario.current));
      }}
    />
  );
  return live ? <LiveView tabs={tabs} onSimulate={(values: Partial<Values>) => open(new URLSearchParams(toAddress(values)))} /> : <SimulatorView tabs={tabs} />;
}
