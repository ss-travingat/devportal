'use client';

import {
  Fragment,
  forwardRef,
  useImperativeHandle,
  useRef,
  type ClipboardEvent,
  type KeyboardEvent,
} from 'react';

export interface OtpInputHandle {
  focus: (index?: number) => void;
}

interface OtpInputProps {
  /** One entry per box: a single digit, or '' for an empty box. */
  value: string[];
  onChange: (value: string[]) => void;
  /** Called with the full code whenever a change fills the last empty box. */
  onComplete?: (code: string) => void;
  disabled?: boolean;
  invalid?: boolean;
  autoFocus?: boolean;
}

/**
 * A row of single-digit boxes for a one-time code. Typing moves to the next
 * box, Backspace on an empty box goes back, arrow keys move, and pasting (or
 * the phone's code autofill) fills every box at once.
 * Same behaviour as travingat-admin's components/ui/OtpInput.tsx. The design system's
 * sign-in (design-system/login/OtpInput.tsx) is a copy of this file: change both.
 */
export const OtpInput = forwardRef<OtpInputHandle, OtpInputProps>(function OtpInput(
  { value, onChange, onComplete, disabled = false, invalid = false, autoFocus = false },
  ref
) {
  const length = value.length;
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  const focusBox = (index: number) => {
    const box = inputs.current[Math.max(0, Math.min(length - 1, index))];
    box?.focus();
    box?.select();
  };

  useImperativeHandle(ref, () => ({
    focus: (index = 0) => focusBox(index),
  }));

  const update = (next: string[]) => {
    onChange(next);
    if (next.every((d) => d !== '') && value.some((d) => d === '')) {
      onComplete?.(next.join(''));
    }
  };

  const fillFrom = (start: number, digits: string) => {
    const next = [...value];
    let i = start;
    for (const d of digits) {
      if (i >= length) break;
      next[i] = d;
      i += 1;
    }
    update(next);
    focusBox(i >= length ? length - 1 : i);
  };

  const onBoxChange = (index: number, raw: string) => {
    const digits = raw.replace(/\D/g, '');
    if (digits === '') {
      const next = [...value];
      next[index] = '';
      update(next);
      return;
    }
    // A box already holding a digit receives two characters: keep the new one.
    if (digits.length === 2 && value[index] !== '' && digits.includes(value[index])) {
      const typed = digits[0] === value[index] ? digits[1] : digits[0];
      fillFrom(index, typed);
      return;
    }
    fillFrom(index, digits);
  };

  const onKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && value[index] === '' && index > 0) {
      e.preventDefault();
      const next = [...value];
      next[index - 1] = '';
      onChange(next);
      focusBox(index - 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      focusBox(index - 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      focusBox(index + 1);
    }
  };

  const onPaste = (index: number, e: ClipboardEvent<HTMLInputElement>) => {
    const digits = e.clipboardData.getData('text').replace(/\D/g, '');
    if (!digits) return;
    e.preventDefault();
    fillFrom(digits.length >= length ? 0 : index, digits.slice(0, length));
  };

  const half = Math.ceil(length / 2);

  return (
    <div className="flex items-center justify-between gap-2" role="group" aria-label="Sign-in code">
      {value.map((digit, index) => (
        <Fragment key={index}>
          {index === half && <span aria-hidden className="w-2 h-[2px] shrink-0 rounded-full bg-zinc-700" />}
          <input
            ref={(el) => {
              inputs.current[index] = el;
            }}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            maxLength={index === 0 ? length : 2}
            autoFocus={autoFocus && index === 0}
            disabled={disabled}
            value={digit}
            aria-label={`Digit ${index + 1} of ${length}`}
            aria-invalid={invalid || undefined}
            onChange={(e) => onBoxChange(index, e.target.value)}
            onKeyDown={(e) => onKeyDown(index, e)}
            onPaste={(e) => onPaste(index, e)}
            onFocus={(e) => e.target.select()}
            className={[
              'h-12 w-full min-w-0 max-w-[46px] rounded-lg border bg-zinc-950/80 text-center text-[20px] font-semibold font-mono text-white',
              'transition-colors focus:outline-none focus:ring-1 disabled:opacity-50',
              invalid
                ? 'border-red-500/50 focus:border-red-400 focus:ring-red-500/30'
                : digit
                  ? 'border-zinc-600 focus:border-zinc-500 focus:ring-zinc-700/50'
                  : 'border-zinc-800 focus:border-zinc-600 focus:ring-zinc-700/50',
            ].join(' ')}
          />
        </Fragment>
      ))}
    </div>
  );
});
