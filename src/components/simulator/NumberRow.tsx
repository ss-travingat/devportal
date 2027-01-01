"use client";

import { useId, useState } from "react";
import { input, type Key } from "./inputs";
import { tidy, type ScenarioState } from "./useScenario";
import styles from "./simulator.module.css";

/** One number: its name, a field, a grey line if there is something to say, and for the important ones a slider. */
export function NumberRow({ name, scenario, rate, fromServices }: { name: Key; scenario: ScenarioState; /** Rupees for a dollar, when those are shown. */ rate?: number; fromServices?: boolean }) {
  const id = useId();
  const { label, note, money, unit, slider } = input(name);
  const factor = money && rate ? rate : 1;
  const show = (value: number) => tidy(name, value * factor).toLocaleString("en-US", { maximumFractionDigits: 6 });
  const value = scenario.values[name];
  // What is being typed, until the field is left: "1." is not a number yet.
  const [typed, setTyped] = useState<string | null>(null);
  const from = name in scenario.changed ? `Was ${money ? (rate ? "₹" : "$") : ""}${show(scenario.start[name])}` : fromServices && "From our Services page";
  const under = [from, !fromServices && note].filter(Boolean).join(". ");

  return (
    <div className={styles.row}>
      <label htmlFor={id}>{label}</label>
      <span className={styles.number}>
        {money && <span aria-hidden>{rate ? "₹" : "$"}</span>}
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          value={typed ?? show(value)}
          aria-describedby={under ? `${id}-note` : undefined}
          onChange={(e) => {
            setTyped(e.target.value);
            const number = Number(e.target.value.replaceAll(",", ""));
            if (e.target.value.trim() && Number.isFinite(number)) scenario.change({ [name]: number / factor });
          }}
          onBlur={() => setTyped(null)}
        />
        {unit && <span aria-hidden>{unit}</span>}
      </span>
      {slider && (
        <input
          type="range"
          className={styles.slider}
          aria-label={`${label}, slider`}
          min={0}
          max={slider}
          step={slider > 10_000 ? 100 : 1}
          value={Math.min(value, slider)}
          style={{ "--filled": `${(100 * Math.min(value, slider)) / slider}%` } as React.CSSProperties}
          onChange={(e) => {
            setTyped(null);
            scenario.change({ [name]: Number(e.target.value) });
          }}
        />
      )}
      {under && <small id={`${id}-note`}>{under}</small>}
    </div>
  );
}
