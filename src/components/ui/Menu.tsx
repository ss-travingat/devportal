"use client";

import * as Popover from "@radix-ui/react-popover";
import { Fragment, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Icon, IconButton } from "@/design-system";
import styles from "./Menu.module.css";

export interface MenuItem {
  label: string;
  /** A Lucide icon, 16 px. */
  icon?: ReactNode;
  onSelect?: () => void;
  /** Goes to a page instead. */
  href?: string;
  newTab?: boolean;
  destructive?: boolean;
  disabled?: boolean;
  /** Draws a line above it. */
  separated?: boolean;
}

/** The "more" button of a row or a page, with its list of actions. */
export function Menu({ label, items }: { /** Says whose actions these are: "Actions for asha@example.com". */ label: string; items: MenuItem[] }) {
  const [open, setOpen] = useState(false);
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const anchor = useRef<HTMLSpanElement>(null);
  const list = useRef<HTMLDivElement>(null);

  const toggle = () => {
    // An open dialog covers the whole page, so a menu opened in one has to be drawn in it.
    setContainer(anchor.current?.closest("dialog") ?? null);
    setOpen(!open);
  };

  const move = (e: KeyboardEvent) => {
    if (e.key === "Tab") return setOpen(false);
    const all = [...(list.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    const at = all.indexOf(document.activeElement as HTMLElement);
    const next = { ArrowDown: at + 1, ArrowUp: at < 0 ? all.length - 1 : at - 1, Home: 0, End: all.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    all[(next + all.length) % all.length]?.focus();
  };

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Anchor asChild>
        <span ref={anchor} className="inline-flex">
          <IconButton label={label} size="sm" variant="ghost" expanded={open} icon={<Icon name="more" size={20} />} onPress={toggle} />
        </span>
      </Popover.Anchor>
      <Popover.Portal container={container}>
        <Popover.Content
          ref={list}
          role="menu"
          aria-label={label}
          align="end"
          sideOffset={6}
          collisionPadding={16}
          className={`ds ${styles.menu}`}
          onKeyDown={move}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            list.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
          }}
          onCloseAutoFocus={(e) => {
            // There is no Radix trigger here. Leave focus alone if the action has already moved it into a dialog.
            e.preventDefault();
            if (!document.activeElement || document.activeElement === document.body)
              anchor.current?.querySelector("button")?.focus();
          }}
          // The button itself closes it; without this, closing on the press down would open it again on the click.
          onInteractOutside={(e) => {
            if (anchor.current?.contains(e.target as Node)) e.preventDefault();
          }}
        >
          {items.map((item) => (
            <Fragment key={item.label}>
              {item.separated && <div role="separator" className={styles.separator} />}
              <Item item={item} close={() => setOpen(false)} opener={() => anchor.current?.querySelector("button")} />
            </Fragment>
          ))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function Item({ item, close, opener }: { item: MenuItem; close: () => void; opener: () => HTMLElement | null | undefined }) {
  const shared = {
    role: "menuitem",
    tabIndex: -1,
    className: `${styles.item} ${item.destructive ? styles.destructive : ""}`,
  };
  const content = (
    <>
      {item.icon}
      {item.label}
    </>
  );
  if (item.href && !item.disabled)
    return (
      <a {...shared} href={item.href} target={item.newTab ? "_blank" : undefined} rel={item.newTab ? "noopener noreferrer" : undefined} onClick={close}>
        {content}
      </a>
    );
  return (
    <button
      {...shared}
      type="button"
      aria-disabled={item.disabled || undefined}
      onClick={() => {
        if (item.disabled) return;
        close();
        // The list is about to go. A dialog opened now gives focus back to what had it: that must be the menu's button.
        opener()?.focus();
        item.onSelect?.();
      }}
    >
      {content}
    </button>
  );
}
