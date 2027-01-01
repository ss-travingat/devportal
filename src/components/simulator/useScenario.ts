"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { fromAddress, input, START, toAddress, within, type Key, type Values } from "./inputs";

interface Scenario {
  /** Only what differs from the start. */
  changed: Partial<Values>;
  rupees: boolean;
}

const read = (params: URLSearchParams): Scenario => ({
  changed: fromAddress(params),
  rupees: params.get("currency") === "INR",
});
const write = ({ changed, rupees }: Scenario) =>
  new URLSearchParams({ ...(rupees ? { currency: "INR" } : {}), ...toAddress(changed) }).toString();

/** The scenario, also kept in the address so that a link opens the same one. `base` is what Services says we pay. */
export function useScenario(base: number | undefined) {
  const address = useSearchParams().toString();
  const [scenario, setScenario] = useState(() => read(new URLSearchParams(address)));
  const written = useRef(address);

  // The page holds the scenario and the address follows: Safari refuses an address that changes as fast as a slider.
  const next = write(scenario);
  useEffect(() => {
    if (next === written.current) return;
    const timer = setTimeout(() => {
      written.current = next;
      window.history.replaceState(null, "", next ? `?${next}` : window.location.pathname);
    }, 300);
    return () => clearTimeout(timer);
  }, [next]);
  useEffect(() => {
    if (address === written.current) return;
    // Something else changed it, such as the link in the menu.
    written.current = address;
    setScenario(read(new URLSearchParams(address)));
  }, [address]);

  const start: Values = { ...START, base: base ?? START.base };
  const change = (values: Partial<Values>, from?: Partial<Values>) =>
    setScenario((now) => {
      const changed = { ...(from ?? now.changed) };
      for (const [key, value] of Object.entries(values) as [Key, number][]) {
        const kept = within(key, value);
        if (kept === start[key]) delete changed[key];
        else changed[key] = kept;
      }
      return { ...now, changed };
    });
  return {
    values: { ...start, ...scenario.changed },
    start,
    changed: scenario.changed,
    rupees: scenario.rupees,
    change: (values: Partial<Values>) => change(values),
    /** Only these differ from the start: whatever was changed before is gone. */
    fill: (values: Partial<Values>) => change(values, {}),
    reset: () => setScenario((now) => ({ ...now, changed: {} })),
    setRupees: (rupees: boolean) => setScenario((now) => ({ ...now, rupees })),
    /** The link to this scenario, also while the address is still catching up. */
    link: () => `${window.location.origin}${window.location.pathname}${next ? `?${next}` : ""}`,
  };
}
export type ScenarioState = ReturnType<typeof useScenario>;

/** Up to eight decimals, without the noise a calculation leaves: 0.015, not 0.015000000000000001. */
export const tidy = (key: Key, value: number) => Number(value.toFixed(input(key).money && value >= 1 ? 2 : 6));
