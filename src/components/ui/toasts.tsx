"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Toast, type ToastProps } from "@/design-system";
import { useIsPhone } from "./useIsPhone";
import styles from "./toasts.module.css";

type Message = Pick<ToastProps, "kind" | "title" | "message">;

const Show = createContext<((message: Message) => void) | null>(null);

const STAYS = 5000;

/** Shows short messages in the corner after something happened. Errors stay until they are closed. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<(Message & { id: number })[]>([]);
  const nextId = useRef(0);
  const phone = useIsPhone();

  const close = useCallback((id: number) => setToasts((all) => all.filter((toast) => toast.id !== id)), []);
  const show = useCallback((message: Message) => {
    const id = nextId.current++;
    setToasts((all) => {
      // The same message again takes the place of the first one.
      const others = all.filter((toast) => toast.title !== message.title || toast.message !== message.message);
      // Three at most, so they never cover the page.
      return [...others.slice(-2), { ...message, id }];
    });
  }, []);

  return (
    <Show.Provider value={show}>
      {children}
      {/* Always there, so screen readers notice what is added to it. */}
      <div className={`ds ${styles.stack}`} role="status">
        {toasts.map((toast) => (
          <Timed key={toast.id} stays={toast.kind === "error" ? null : STAYS} onDone={() => close(toast.id)}>
            <Toast
              kind={toast.kind}
              title={toast.title}
              message={toast.message}
              layout={phone ? "phone" : "desktop"}
              onClose={() => close(toast.id)}
            />
          </Timed>
        ))}
      </div>
    </Show.Provider>
  );
}

function Timed({ stays, onDone, children }: { stays: number | null; onDone: () => void; children: ReactNode }) {
  const done = useRef(onDone);
  const [held, setHeld] = useState(false);
  useEffect(() => {
    done.current = onDone;
  });
  // Waits while the pointer or the keyboard is on it, so nobody loses a message they are reading.
  useEffect(() => {
    if (stays === null || held) return;
    const timer = setTimeout(() => done.current(), stays);
    return () => clearTimeout(timer);
  }, [stays, held]);
  return (
    <div onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
      {children}
    </div>
  );
}

/** `const toast = useToast(); toast({ title: "Profile deleted" })`. For problems while a dialog is open, show them in the dialog. */
export function useToast() {
  const show = useContext(Show);
  if (!show) throw new Error("useToast needs a ToastProvider above it");
  return show;
}
