"use client";
import { useRef } from "react";
import { cn } from "@/src/shared/lib/utils";

/** Six-box OTP input: auto-advance, backspace navigation and paste support. */
export function OtpInput({ value, onChange, invalid }: { value: string; onChange: (v: string) => void; invalid?: boolean }) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? "");

  const setDigit = (i: number, d: string) => {
    const next = digits.slice();
    next[i] = d.replace(/\D/g, "").slice(-1);
    onChange(next.join(""));
    if (d && i < 5) refs.current[i + 1]?.focus();
  };

  return (
    <div className="flex justify-center gap-2" dir="ltr">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => { refs.current[i] = el; }}
          value={d}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          aria-label={`OTP digit ${i + 1}`}
          onChange={(e) => setDigit(i, e.target.value)}
          onKeyDown={(e) => { if (e.key === "Backspace" && !d && i > 0) refs.current[i - 1]?.focus(); }}
          onPaste={(e) => {
            e.preventDefault();
            const text = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
            if (text) { onChange(text); refs.current[Math.min(text.length, 5)]?.focus(); }
          }}
          className={cn(
            "h-14 w-11 rounded-xl border bg-surface text-center text-2xl font-bold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            invalid ? "border-red-500" : "border-border"
          )}
        />
      ))}
    </div>
  );
}
