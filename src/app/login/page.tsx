"use client";

import { FormEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { OtpInput, type OtpInputHandle, TextField } from "@/components/ui";
import { Button, Logo, Spinner, Text, TextLink } from "@/design-system";
import { safeNext } from "@/lib/safe-next";
import styles from "./login.module.css";

const CODE_LENGTH = 6;
/** Admins are Travingat staff only. The backend enforces the same rule. */
const ADMIN_EMAIL = /^[^\s@]+@travingat\.com$/i;
/** Frontend limit: one code per address per minute (the backend also limits). */
const RESEND_COOLDOWN_SECONDS = 60;
const emptyCode = () => Array<string>(CODE_LENGTH).fill("");

/**
 * Counts down to a deadline, in whole seconds. It reads the clock each tick
 * (like the landing Get Featured form), so it stays right in a background tab.
 */
function useCountdown() {
  const [deadline, setDeadline] = useState(0);
  // Set by start(): the page is prepared before anyone opens it, when the clock means nothing yet.
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (deadline <= Date.now()) return;
    const t = setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (n >= deadline) clearInterval(t);
    }, 500);
    return () => clearInterval(t);
  }, [deadline]);
  const start = (seconds: number) => {
    const n = Date.now();
    setNow(n);
    setDeadline(n + seconds * 1000);
  };
  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000));
  return [seconds, start] as const;
}

/** A refused step: what the backend said, and for "too many attempts" how long to wait. */
class Refused extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly wait: number,
  ) {
    super(message);
  }
}

async function post(path: string, body: unknown): Promise<void> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (response.ok) return;
  const data = await response.json().catch(() => ({}));
  const wait = Number(data?.retry_after) || parseInt(response.headers.get("Retry-After") ?? "", 10) || 0;
  throw new Refused(typeof data?.error === "string" ? data.error : "", response.status, wait);
}

export default function LoginPage() {
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [digits, setDigits] = useState<string[]>(emptyCode);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [lockoutSeconds, setLockoutSeconds] = useCountdown();
  const [resendSeconds, setResendSeconds] = useCountdown();
  const otpRef = useRef<OtpInputHandle>(null);
  // Who the last code went to: within the cooldown, sending to them again just reopens the code step.
  const [sentTo, setSentTo] = useState("");

  const locked = lockoutSeconds > 0;

  // To the first box whenever a code can be typed again: a new code, a wrong one, or the end of a lockout.
  // The boxes are off while a request runs, and a box that is off can't take the cursor.
  // Before the boxes are painted: moved any later, it could overwrite a digit that was already typed.
  useLayoutEffect(() => {
    if (step === "code" && !submitting && !locked) otpRef.current?.focus(0);
  }, [step, submitting, locked]);

  // An already signed-in visitor never sees this page: src/proxy.ts sends them on.

  const handleError = (err: unknown, fallback: string) => {
    if (err instanceof Refused) {
      // The lockout says it itself, with a live countdown.
      if (err.status === 429) setLockoutSeconds(err.wait || 60);
      setError(err.status === 429 ? "" : err.message || fallback);
      return;
    }
    setError("Network error. Please try again.");
  };

  const requestCode = async (opts: { resend?: boolean } = {}) => {
    const trimmed = email.trim();
    if (!trimmed) {
      setError("Enter your email address.");
      return;
    }
    if (!ADMIN_EMAIL.test(trimmed)) {
      setError("Admins must use an @travingat.com email address.");
      return;
    }
    if (opts.resend && resendSeconds > 0) return;
    const normalized = trimmed.toLowerCase();
    if (!opts.resend && resendSeconds > 0 && normalized === sentTo) {
      // A code went to this address under a minute ago and it still works: don't send another.
      setError("");
      setNotice("");
      setStep("code");
      return;
    }
    setSubmitting(true);
    setError("");
    setNotice("");
    try {
      await post("/api/admin/login/request-code", { email: trimmed });
      setSentTo(normalized);
      setDigits(emptyCode());
      setStep("code");
      setResendSeconds(RESEND_COOLDOWN_SECONDS);
      if (opts.resend)
        setNotice("A new code is on its way. Earlier codes no longer work.");
    } catch (err) {
      handleError(err, "Couldn't send a code. Please try again.");
      // A failed resend still waits, so the button can't be hammered.
      if (opts.resend) {
        setResendSeconds(Math.max(err instanceof Refused ? err.wait : 0, RESEND_COOLDOWN_SECONDS));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const verify = async (code: string) => {
    if (submitting || lockoutSeconds > 0) return;
    if (code.length !== CODE_LENGTH) {
      setError(`Enter all ${CODE_LENGTH} digits.`);
      return;
    }
    setSubmitting(true);
    setError("");
    setNotice("");
    try {
      await post("/api/admin/login/verify", { email: email.trim(), code });
      // A full load, so nothing kept from before the sign-in is shown.
      window.location.assign(safeNext(new URLSearchParams(window.location.search).get("next")));
      return; // keep the button busy while the next page loads
    } catch (err) {
      handleError(err, "That code didn't work. Please try again.");
      setDigits(emptyCode());
    }
    setSubmitting(false);
  };

  const onEmailSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (lockoutSeconds > 0) return;
    requestCode();
  };

  const onCodeSubmit = (e: FormEvent) => {
    e.preventDefault();
    verify(digits.join(""));
  };

  const changeEmail = () => {
    setStep("email");
    setDigits(emptyCode());
    setError("");
    setNotice("");
  };

  const submit = (label: string, busyLabel: string) => (
    <Button
      type="submit"
      size="lg"
      fullWidth
      label={submitting ? busyLabel : locked ? `Try again in ${lockoutSeconds}s` : label}
      iconStart={submitting ? <Spinner size={16} /> : undefined}
      disabled={submitting || locked}
    />
  );
  const lockout = locked && (
    <div role="alert">
      <Text variant="text-sm" color="color-warning-400">
        Too many attempts. You can try again in {lockoutSeconds}s.
      </Text>
    </div>
  );

  return (
    <main className={`ds ${styles.page}`}>
      <div className={styles.column}>
        <div className={styles.intro}>
          <Logo kind="wordmark" height={28} />
          <Text as="h1" variant="h6">
            {step === "email" ? "Sign in to devportal" : "Check your email"}
          </Text>
          {step === "code" && (
            <Text variant="text-sm" color="color-white-400">
              If{" "}
              <span className={styles.email}>{email.trim()}</span> has admin access, a {CODE_LENGTH}-digit code is on
              its way. It expires in 10 minutes.
            </Text>
          )}
        </div>

        {step === "email" ? (
          <form onSubmit={onEmailSubmit} className={styles.form} noValidate>
            <TextField
              label="Admin email"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="you@travingat.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setError("");
              }}
              error={error || undefined}
              disabled={submitting || locked}
              autoFocus
            />
            {lockout}
            {submit("Send code", "Sending…")}
          </form>
        ) : (
          <form onSubmit={onCodeSubmit} className={styles.form}>
            <OtpInput
              ref={otpRef}
              value={digits}
              onChange={(next) => {
                setDigits(next);
                if (error) setError("");
              }}
              onComplete={verify}
              disabled={submitting || locked}
              invalid={!!error}
              autoFocus
            />
            {error && (
              <div role="alert">
                <Text variant="text-sm" color="color-danger-300">
                  {error}
                </Text>
              </div>
            )}
            {notice && (
              <div role="status">
                <Text variant="text-sm" color="color-white-300">
                  {notice}
                </Text>
              </div>
            )}
            {lockout}
            {submit("Sign in", "Checking…")}
            <div className={styles.other}>
              <TextLink label="Use a different email" tone="soft" onPress={changeEmail} disabled={submitting} />
              <TextLink
                label={resendSeconds > 0 ? `Resend code in ${resendSeconds}s` : "Resend code"}
                tone="plain"
                onPress={() => requestCode({ resend: true })}
                disabled={submitting || locked || resendSeconds > 0}
              />
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
