"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";
import { TextField } from "@/components/ui";
import { Button } from "@/design-system";
import styles from "./services.module.css";

/** Adds what was typed ("AI, hosting") to the tags. One that exists already keeps its spelling. */
export function addTags(tags: string[], typed: string, known: string[]): string[] {
  const same = (a: string) => (b: string) => a.toLowerCase() === b.toLowerCase();
  const next = [...tags];
  for (const part of typed.split(",")) {
    const words = part.trim().replace(/\s+/g, " ");
    const tag = known.find(same(words)) ?? words;
    if (tag && !next.some(same(tag))) next.push(tag);
  }
  return next;
}

export function TagField({ value, onChange, suggestions, error, disabled }: { value: string[]; onChange: (tags: string[]) => void; suggestions: string[]; error?: string; disabled?: boolean }) {
  const [typed, setTyped] = useState("");
  const add = (text: string) => {
    const next = addTags(value, text, suggestions);
    if (next.length !== value.length) onChange(next);
    setTyped("");
  };
  const open = suggestions.filter((tag) => !value.some((mine) => mine.toLowerCase() === tag.toLowerCase()));

  return (
    <div className={styles.stack}>
      <TextField
        label="Tags"
        optional
        placeholder="Type a tag and press Enter"
        hint="The service is listed under its first tag."
        error={error}
        disabled={disabled}
        maxLength={30}
        value={typed}
        onChange={(e) => (e.target.value.includes(",") ? add(e.target.value) : setTyped(e.target.value))}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          // It would send the form.
          e.preventDefault();
          add(typed);
        }}
        onBlur={() => add(typed)}
      />
      {value.length > 0 && (
        <ul aria-label="Tags of this service" className={styles.tags}>
          {value.map((tag) => (
            <li key={tag}>
              {tag}
              <button type="button" aria-label={`Remove tag ${tag}`} disabled={disabled} onClick={() => onChange(value.filter((other) => other !== tag))}>
                <X size={14} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      {open.length > 0 && (
        <div role="group" aria-label="Add a tag" className={styles.suggestions}>
          {open.map((tag) => (
            <Button key={tag} label={tag} size="xs" variant="secondary" iconStart={<Plus size={14} />} disabled={disabled} onPress={() => add(tag)} />
          ))}
        </div>
      )}
    </div>
  );
}
