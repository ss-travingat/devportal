"use client";

// The design system's sign-in (design-system/login/LoginPage.tsx, design.travingat.com) is a copy
// of this page: change both.

import React, { Suspense, FormEvent, useState, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, ArrowRight, RefreshCw, Mail } from "lucide-react";
import BrandLogo from "@/components/BrandLogo";
import { OtpInput, type OtpInputHandle } from "@/components/OtpInput";

const CODE_LENGTH = 6;
/** Admins are Travingat staff only. The backend enforces the same rule. */
const ADMIN_EMAIL = /^[^\s@]+@travingat\.com$/i;
/** Frontend limit: one code per address per minute (the backend also limits). */
const RESEND_COOLDOWN_SECONDS = 60;
const emptyCode = () => Array<string>(CODE_LENGTH).fill("");

/** Only same-site paths: never send someone to another site after sign-in. */
function safeNext(value: string | null) {
  return value && value.startsWith("/") && !value.startsWith("//")
    ? value
    : "/";
}

/**
 * Counts down to a deadline, in whole seconds. It reads the clock each tick
 * (like the landing Get Featured form), so it stays right in a background tab.
 */
function useCountdown() {
  const [deadline, setDeadline] = useState(0);
  const [now, setNow] = useState(() => Date.now());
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

type PostResult = {
  ok: boolean;
  status: number;
  data: Record<string, unknown>;
  retryAfter: number;
};

async function post(path: string, body: unknown): Promise<PostResult> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  const retryAfter =
    Number(data?.retry_after) ||
    parseInt(res.headers.get("Retry-After") || "60", 10) ||
    60;
  return { ok: res.ok, status: res.status, data, retryAfter };
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = safeNext(searchParams.get("next"));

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

  /** Shared handling for a non-OK answer. */
  const showFailure = (r: PostResult, fallback: string) => {
    if (r.status === 429) {
      setLockoutSeconds(r.retryAfter);
      setError("");
      return;
    }
    setError(typeof r.data?.error === "string" ? r.data.error : fallback);
  };

  const requestCode = async (resend = false) => {
    const trimmed = email.trim();
    if (!trimmed) {
      setError("Enter your email address.");
      return;
    }
    if (!ADMIN_EMAIL.test(trimmed)) {
      setError("Admins must use an @travingat.com email address.");
      return;
    }

    if (resend && resendSeconds > 0) return;
    const normalized = trimmed.toLowerCase();
    if (!resend && resendSeconds > 0 && normalized === sentTo) {
      // A code went to this address under a minute ago and it still works: don't send another.
      setError("");
      setNotice("");
      setStep("code");
      setTimeout(() => otpRef.current?.focus(0), 0);
      return;
    }
    setSubmitting(true);
    setError("");
    setNotice("");
    try {
      const r = await post("/api/admin/login/request-code", { email: trimmed });
      if (!r.ok) {
        showFailure(r, "Couldn't send a code. Please try again.");
        // A failed resend still waits, so the button can't be hammered.
        if (resend)
          setResendSeconds(Math.max(r.retryAfter, RESEND_COOLDOWN_SECONDS));
        return;
      }
      setSentTo(normalized);
      setDigits(emptyCode());
      setStep("code");
      setResendSeconds(RESEND_COOLDOWN_SECONDS);
      if (resend)
        setNotice("A new code is on its way. Earlier codes no longer work.");
      setTimeout(() => otpRef.current?.focus(0), 0);
    } catch {
      setError(
        "Network connection failed. Please ensure the backend is running.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const verify = async (code: string) => {
    if (submitting || locked) return;
    if (code.length !== CODE_LENGTH) {
      setError(`Enter all ${CODE_LENGTH} digits.`);
      return;
    }

    setSubmitting(true);
    setError("");
    setNotice("");
    try {
      const r = await post("/api/admin/login/verify", {
        email: email.trim(),
        code,
      });
      if (r.ok) {
        router.push(nextUrl);
        router.refresh();
        return; // keep the button busy while the next page loads
      }
      showFailure(r, "That code didn't work. Please try again.");
    } catch {
      setError(
        "Network connection failed. Please ensure the backend is running.",
      );
    }
    setDigits(emptyCode());
    setTimeout(() => otpRef.current?.focus(0), 0);
    setSubmitting(false);
  };

  const onEmailSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!locked) requestCode();
  };

  const onCodeSubmit = (e: FormEvent) => {
    e.preventDefault();
    verify(digits.join(""));
  };

  const codeComplete = digits.every((d) => d !== "");

  const feedback = locked ? (
    <div
      role="alert"
      className="rounded-lg border border-amber-500/20 bg-amber-500/8 p-3 text-[12px] text-amber-400 flex items-start gap-2.5"
    >
      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
      <span>
        Too many attempts. You can try again in{" "}
        <strong className="font-mono text-amber-200">{lockoutSeconds}s</strong>.
      </span>
    </div>
  ) : error ? (
    <div
      role="alert"
      className="rounded-lg border border-red-500/20 bg-red-500/8 p-3 text-[12px] text-red-400 flex items-start gap-2"
    >
      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
      <span>{error}</span>
    </div>
  ) : notice ? (
    <p role="status" className="text-[12px] text-emerald-400/90">
      {notice}
    </p>
  ) : null;

  const submitButton = (
    label: string,
    busyLabel: string,
    disabled: boolean,
  ) => (
    <button
      type="submit"
      disabled={disabled}
      className="w-full flex items-center justify-center gap-2 py-2.5 px-4 text-[13px] font-semibold rounded-lg bg-white text-zinc-950 hover:bg-zinc-100 transition-colors shadow-sm disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
    >
      {submitting ? (
        <>
          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          <span>{busyLabel}</span>
        </>
      ) : (
        <>
          <span>{locked ? `Try again in ${lockoutSeconds}s` : label}</span>
          {!locked && <ArrowRight className="w-3.5 h-3.5" />}
        </>
      )}
    </button>
  );

  return (
    <div className="w-full max-w-95 space-y-6">
      {/* Brand */}
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="w-11 h-11 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center shadow-lg">
          <BrandLogo size={22} className="text-white" />
        </div>
        <div>
          <h1 className="text-[20px] font-bold tracking-tight text-white">
            Developer Portal
          </h1>
          <p className="text-[12px] text-white/50 mt-1">
            Travingat internal infrastructure dashboard
          </p>
        </div>
      </div>

      {/* Card */}
      <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 backdrop-blur-sm p-6 shadow-2xl space-y-5">
        {step === "email" ? (
          <form onSubmit={onEmailSubmit} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <div className="relative">
                <input
                  id="admin-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  // Blank, not empty: :placeholder-shown tells the label whether the field is empty.
                  placeholder=" "
                  disabled={submitting || locked}
                  className="peer h-12 w-full pl-4 pr-10 text-[13px] bg-transparent border border-zinc-800 rounded-lg text-white outline-none hover:border-zinc-700 focus:border-zinc-500 transition-colors disabled:opacity-50"
                  autoFocus
                />
                {/* Floating label: inside the box when empty, on the top border when focused or filled. */}
                <label
                  htmlFor="admin-email"
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 px-1 text-[13px] text-white/40 bg-[#121213] transition-all duration-150 peer-focus:top-0 peer-focus:text-[11px] peer-focus:text-white/80 peer-[:not(:placeholder-shown)]:top-0 peer-[:not(:placeholder-shown)]:text-[11px] peer-disabled:opacity-50"
                >
                  Admin email
                </label>
                <Mail className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/30" />
              </div>
            </div>
            {feedback}
            {submitButton("Send code", "Sending...", submitting || locked)}
          </form>
        ) : (
          <form onSubmit={onCodeSubmit} className="space-y-4">
            <p className="text-[12px] text-white/50 leading-relaxed">
              If{" "}
              <span className="text-white/80 font-medium break-all">
                {email.trim()}
              </span>{" "}
              has admin access, a {CODE_LENGTH}-digit code is on its way. It
              expires in 10 minutes.
            </p>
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
            {feedback}
            {submitButton(
              "Sign in",
              "Verifying...",
              submitting || locked || !codeComplete,
            )}
            <div className="flex items-center justify-between text-[12px]">
              <button
                type="button"
                onClick={() => {
                  setStep("email");
                  setDigits(emptyCode());
                  setError("");
                  setNotice("");
                }}
                disabled={submitting}
                className="text-white/45 hover:text-white transition-colors disabled:opacity-50 cursor-pointer"
              >
                Use a different email
              </button>
              <button
                type="button"
                onClick={() => requestCode(true)}
                disabled={submitting || locked || resendSeconds > 0}
                className="text-white/70 hover:text-white transition-colors disabled:text-white/30 disabled:cursor-not-allowed cursor-pointer"
              >
                {resendSeconds > 0
                  ? `Resend code in ${resendSeconds}s`
                  : "Resend code"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="flex-1 w-full min-h-screen bg-[#0e0e0e] flex items-center justify-center p-6">
      {/* Subtle radial gradient */}
      <div
        className="pointer-events-none fixed inset-0 opacity-30"
        style={{
          background:
            "radial-gradient(ellipse 60% 50% at 50% 0%, rgba(90,69,249,0.12) 0%, transparent 70%)",
        }}
      />
      <Suspense
        fallback={
          <div className="text-white/30 text-[13px] animate-pulse">
            Loading...
          </div>
        }
      >
        <LoginForm />
      </Suspense>
    </div>
  );
}
