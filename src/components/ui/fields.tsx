"use client";

import { Check, ChevronDown, Search } from "lucide-react";
import { useId, type ComponentPropsWithRef, type ReactNode } from "react";
import { IconButton, Icon } from "@/design-system";
import styles from "./fields.module.css";

interface FieldText {
  /** The words above the field. */
  label: string;
  /** Hides the label, for a field whose place on the page says what it is. Screen readers still hear it. */
  labelHidden?: boolean;
  /** Adds "(optional)" to the label. */
  optional?: boolean;
  /** A grey line under the field. */
  hint?: ReactNode;
  /** What is wrong with it. Replaces the hint. */
  error?: string;
}

function Field({
  id,
  label,
  labelHidden,
  optional,
  hint,
  error,
  disabled,
  children,
}: FieldText & { id: string; disabled?: boolean; children: ReactNode }) {
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={labelHidden ? "sr-only" : styles.label}>
        {label}
        {optional && <span className={styles.optional}> (optional)</span>}
      </label>
      <div className={styles.control} data-invalid={!!error} data-disabled={!!disabled}>
        {children}
      </div>
      {(error || hint) && (
        <p id={`${id}-note`} className={`${styles.note} ${error ? styles.error : ""}`} role={error ? "alert" : undefined}>
          {error || hint}
        </p>
      )}
    </div>
  );
}

const described = (id: string, { hint, error }: FieldText) => ({
  "aria-describedby": hint || error ? `${id}-note` : undefined,
  "aria-invalid": error ? (true as const) : undefined,
});

type Native<T extends "input" | "textarea" | "select"> = Omit<ComponentPropsWithRef<T>, "className" | "style">;

export function TextField({ label, labelHidden, optional, hint, error, id, ...input }: FieldText & Native<"input">) {
  const ownId = useId();
  const fieldId = id ?? ownId;
  return (
    <Field {...{ label, labelHidden, optional, hint, error }} id={fieldId} disabled={input.disabled}>
      <input type="text" {...input} {...described(fieldId, { label, hint, error })} id={fieldId} className={styles.input} />
    </Field>
  );
}

export function TextArea({ label, labelHidden, optional, hint, error, id, ...area }: FieldText & Native<"textarea">) {
  const ownId = useId();
  const fieldId = id ?? ownId;
  return (
    <Field {...{ label, labelHidden, optional, hint, error }} id={fieldId} disabled={area.disabled}>
      <textarea
        {...area}
        {...described(fieldId, { label, hint, error })}
        id={fieldId}
        className={`${styles.input} ${styles.area}`}
      />
    </Field>
  );
}

export interface SelectOption {
  value: string;
  label: string;
}

/** The browser's own list, so it works with the keyboard and opens the phone's picker. */
export function Select({
  label,
  labelHidden,
  optional,
  hint,
  error,
  id,
  options,
  ...select
}: FieldText & Native<"select"> & { options: SelectOption[] }) {
  const ownId = useId();
  const fieldId = id ?? ownId;
  return (
    <Field {...{ label, labelHidden, optional, hint, error }} id={fieldId} disabled={select.disabled}>
      <select
        {...select}
        {...described(fieldId, { label, hint, error })}
        id={fieldId}
        className={`${styles.input} ${styles.select}`}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown size={16} className={styles.chevron} aria-hidden />
    </Field>
  );
}

/** Search above a list. The label is for screen readers; the placeholder says what can be searched. */
export function SearchField({
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <Field id={id} label={label} labelHidden>
      <Search size={16} aria-hidden />
      <input
        id={id}
        type="search"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={styles.input}
      />
      {value && (
        <IconButton label="Clear search" size="2xs" variant="ghost" icon={<Icon name="close" size={16} />} onPress={() => onChange("")} />
      )}
    </Field>
  );
}

interface ChoiceProps {
  label: string;
  labelHidden?: boolean;
  hint?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

function Choice({ kind, label, labelHidden, hint, checked, onChange, disabled }: ChoiceProps & { kind: "box" | "track" }) {
  const id = useId();
  return (
    <div className={styles.choice}>
      <span className={styles[kind]}>
        <input
          id={id}
          type="checkbox"
          role={kind === "track" ? "switch" : undefined}
          checked={checked}
          disabled={disabled}
          aria-describedby={hint ? `${id}-note` : undefined}
          onChange={(e) => onChange(e.target.checked)}
          className={styles.native}
        />
        {kind === "box" ? <Check size={14} strokeWidth={3} aria-hidden /> : <span className={styles.thumb} aria-hidden />}
      </span>
      <span className={labelHidden && !hint ? "sr-only" : styles.choiceText}>
        <label htmlFor={id} className={labelHidden ? "sr-only" : styles.label}>
          {label}
        </label>
        {hint && (
          <span id={`${id}-note`} className={styles.note}>
            {hint}
          </span>
        )}
      </span>
    </div>
  );
}

/** Picks something that takes effect when the form is saved. */
export const Checkbox = (props: ChoiceProps) => <Choice kind="box" {...props} />;

/** Turns something on or off at once. */
export const Switch = (props: ChoiceProps) => <Choice kind="track" {...props} />;
