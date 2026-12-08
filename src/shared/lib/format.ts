"use client";
import { useLocale } from "next-intl";

/**
 * Shared date formatting (phase 7): Cairo timezone, Arabic (ar-EG) or
 * English (en-GB) depending on the active UI locale. Returns "—" for
 * missing/invalid values so screens never print raw ISO strings.
 */
export function formatDateTime(iso: string | null | undefined, locale: string, withTime = true): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", {
    dateStyle: "medium",
    ...(withTime ? { timeStyle: "short" } : {}),
    timeZone: "Africa/Cairo",
  }).format(d);
}

export function useFormatDate() {
  const locale = useLocale();
  return (iso: string | null | undefined, withTime = true) => formatDateTime(iso, locale, withTime);
}

/** "1:25" style duration from seconds (live attendance). */
export function formatDuration(totalSeconds: number | null | undefined): string {
  if (totalSeconds === null || totalSeconds === undefined) return "—";
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  return `${m}:${String(sec).padStart(2, "0")}`;
}
