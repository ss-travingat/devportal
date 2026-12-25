import * as React from "react";

type WaitlistBarProps = {
  apiUrl?: string;
  inputPlaceholder?: string;
  submitLabel?: string;
  loadingLabel?: string;
  showMessage?: boolean;
  onSuccess?: () => void;
};

// Full address on purpose: on travingat.com a relative /api/waitlist goes to
// Framer, not to our API.
const DEFAULT_API_URL = "https://app.travingat.com/api/waitlist";

// Cloudflare Turnstile site key (public), the same as the app's
// NEXT_PUBLIC_TURNSTILE_SITE_KEY. Empty: no check, sign-ups go as before.
const TURNSTILE_SITE_KEY = "0x4AAAAAAGwWDEeDlFc3kprY";

// Copy of the app's src/lib/turnstile.ts (Framer can't import it): a one-time
// token for the sign-up. The widget only shows when Cloudflare wants a tick;
// on any problem the sign-up goes without a token and the API decides.
type TurnstileApi = { render: (el: HTMLElement, options: Record<string, unknown>) => string; remove: (id: string) => void };
let turnstileScript: Promise<TurnstileApi | null> | null = null;
const loadTurnstile = (): Promise<TurnstileApi | null> => {
  const w = window as unknown as { turnstile?: TurnstileApi };
  if (w.turnstile) return Promise.resolve(w.turnstile);
  if (!turnstileScript) {
    turnstileScript = new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.onload = () => resolve(w.turnstile ?? null);
      script.onerror = () => {
        turnstileScript = null;
        resolve(null);
      };
      document.head.appendChild(script);
    });
  }
  return turnstileScript;
};

const getTurnstileToken = async (action: string, slot?: HTMLElement | null): Promise<string | undefined> => {
  if (!TURNSTILE_SITE_KEY || typeof window === "undefined") return undefined;
  const api = await loadTurnstile();
  if (!api) return undefined;
  // Inside the form's slot (above the button) when there is one; it opens only
  // while Cloudflare shows the checkbox. Otherwise at the bottom of the screen.
  const inForm = !!slot && slot.isConnected;
  const container = document.createElement("div");
  if (inForm) {
    container.style.cssText = "display:flex;justify-content:center;width:100%;";
    slot.appendChild(container);
  } else {
    container.style.cssText = "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483647;";
    document.body.appendChild(container);
  }
  const showSlot = (visible: boolean) => {
    if (inForm) slot.style.marginBottom = visible ? "12px" : "0";
  };
  return new Promise((resolve) => {
    let widgetId: string | null = null;
    let settled = false;
    const finish = (token: string | undefined) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (widgetId !== null) {
        try {
          api.remove(widgetId);
        } catch {
          /* already gone */
        }
      }
      container.remove();
      showSlot(false);
      resolve(token);
    };
    const timer = setTimeout(() => finish(undefined), 60_000);
    try {
      widgetId = api.render(container, {
        sitekey: TURNSTILE_SITE_KEY,
        action,
        appearance: "interaction-only",
        callback: (token: string) => finish(token),
        "error-callback": () => finish(undefined),
        "expired-callback": () => finish(undefined),
        "timeout-callback": () => finish(undefined),
        "before-interactive-callback": () => showSlot(true),
        "after-interactive-callback": () => showSlot(false),
      });
    } catch {
      finish(undefined);
    }
  });
};

const COULD_NOT_REACH = "We couldn't reach the waitlist. Please check your connection and try again.";

function useWaitlistForm(apiUrl: string) {
  const [email, setEmail] = React.useState("");
  const [status, setStatus] = React.useState<"idle" | "loading" | "success" | "error" | "duplicate">("idle");
  const [message, setMessage] = React.useState("");
  const turnstileSlot = React.useRef<HTMLDivElement>(null);

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = email.trim().toLowerCase();

    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setStatus("error");
      setMessage("Please enter a valid email address.");
      return;
    }

    setStatus("loading");
    setMessage("");

    try {
      const turnstile_token = await getTurnstileToken("waitlist", turnstileSlot.current);
      const res = await fetch(apiUrl, {
        method: "POST",
        mode: "cors",
        credentials: "omit",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed, turnstile_token }),
      });

      const responseText = await res.text();
      let reply: { error?: string; message?: string; email?: string[] } | null = null;
      try {
        const parsed = JSON.parse(responseText);
        if (parsed && typeof parsed === "object") reply = parsed;
      } catch {
        // Not JSON: something other than our API answered (see below).
      }

      if (res.status === 409) {
        setStatus("duplicate");
        setMessage("You're already on the waitlist!");
        return;
      }

      // Our API always answers in JSON. Anything else (a password or challenge
      // page, a proxy's error page), even with a 200, means nobody signed up.
      if (!reply) {
        setStatus("error");
        setMessage(COULD_NOT_REACH);
        return;
      }

      if (!res.ok) {
        setStatus("error");
        setMessage(
          reply.error || reply.message || reply.email?.[0] || `Something went wrong (${res.status}). Please try again.`,
        );
        return;
      }

      setStatus("success");
      setMessage("Check your email to confirm your spot.");
      setEmail("");
    } catch {
      setStatus("error");
      setMessage(COULD_NOT_REACH);
    }
  };

  return { email, setEmail, status, message, submit, turnstileSlot };
}

export default function MobileWaitlist({
  apiUrl = DEFAULT_API_URL,
  inputPlaceholder = "Enter your email",
  submitLabel = "Get early access",
  loadingLabel = "Joining...",
  showMessage = true,
  onSuccess,
}: WaitlistBarProps) {
  const { email, setEmail, status, message, submit, turnstileSlot } = useWaitlistForm(apiUrl);
  const isLoading = status === "loading";
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (status === "success") onSuccess?.();
  }, [onSuccess, status]);

  React.useEffect(() => {
    const id = "framer-inter-googlefont";
    if (typeof document === "undefined" || document.getElementById(id)) return;
    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap";
    document.head.appendChild(link);
  }, []);

  // Ready to type on load, but only when the bar is already on screen: a page can
  // have several (hero and footer), and focusing the footer one scrolled down to it.
  React.useEffect(() => {
    const timer = setTimeout(() => {
      const input = inputRef.current;
      if (!input || document.activeElement !== document.body) return;
      const rect = input.getBoundingClientRect();
      if (rect.width > 0 && rect.top >= 0 && rect.bottom <= window.innerHeight) {
        input.focus({ preventScroll: true });
      }
    }, 100);
    return () => clearTimeout(timer);
  }, []);

  const formStyle: React.CSSProperties = {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    width: "100%",
    height: "auto",
    padding: 0,
    border: "none",
    background: "transparent",
    gap: 12,
    boxSizing: "border-box",
  };

  const inputStyle: React.CSSProperties = {
    width: "100%",
    height: 48,
    // Even padding and centred text: the placeholder and what is typed both sit in the middle. (A left padding of
    // calc(50% - 58px) used to centre only the placeholder, so a typed address started mid-field and ran off the right.)
    padding: "12px 24px",
    background: "#000000",
    border: "1px solid #3d3d3d",
    borderRadius: 9999,
    boxSizing: "border-box",
    outline: "none",
    appearance: "none",
    fontSize: 16,
    fontWeight: 500,
    lineHeight: "24px",
    letterSpacing: "-0.006em",
    color: "#ffffff",
    fontFamily: '"Inter Display", "Inter", sans-serif',
    textAlign: "center",
    caretColor: "#ffffff",
  };

  const buttonStyle: React.CSSProperties = {
    width: "100%",
    height: 48,
    padding: "12px 32px",
    borderRadius: 9999,
    border: "none",
    background: "#ffffff",
    color: "#000000",
    fontSize: 16,
    fontWeight: 500,
    lineHeight: "24px",
    letterSpacing: "-0.006em",
    cursor: isLoading ? "default" : "pointer",
    opacity: isLoading ? 0.6 : 1,
    fontFamily: '"Inter", sans-serif',
    whiteSpace: "nowrap",
    flexShrink: 0,
    boxSizing: "border-box",
  };

  const messageStyle: React.CSSProperties = {
    marginTop: 12,
    fontSize: 14,
    color: status === "success" || status === "duplicate" ? "#4ade80" : "#f87171",
    fontFamily: '"Inter", sans-serif',
    textAlign: "center",
  };

  return (
    <div style={{ width: "100%", fontFamily: '"Inter", sans-serif' }}>
      <style>{`
        .waitlistbar-input::placeholder {
          color: #464646;
          font-size: 16px;
          line-height: 24px;
          letter-spacing: -0.006em;
          font-weight: 500;
          font-family: "Inter Display", "Inter", sans-serif;
          text-align: center;
        }
      `}</style>

      <div ref={turnstileSlot} style={{ display: "flex", justifyContent: "center", width: "100%" }} />
      <form onSubmit={submit} style={formStyle}>
        <input
          ref={inputRef}
          type="email"
          placeholder={inputPlaceholder}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          style={inputStyle}
          className="waitlistbar-input"
        />
        <button
          type="submit"
          disabled={isLoading}
          style={buttonStyle}
        >
          {isLoading ? loadingLabel : submitLabel}
        </button>
      </form>

      {showMessage && message ? <p style={messageStyle}>{message}</p> : null}
    </div>
  );
}
