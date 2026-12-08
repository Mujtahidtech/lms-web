"use client";
import { useTranslations } from "next-intl";
import { Badge } from "@/src/shared/ui";
import type { Exam } from "@/src/entities/exam";

export function ExamStatusBadge({ status }: { status: string }) {
  const t = useTranslations("exams");
  return status === "published" ? (
    <Badge variant="teal">{t("status.published")}</Badge>
  ) : (
    <Badge variant="outline">{t("status.draft")}</Badge>
  );
}

export function QuestionTypeBadge({ type }: { type: string }) {
  const t = useTranslations("exams");
  const label = type === "mcq" ? t("type.mcq") : type === "true_false" ? t("type.true_false") : t("type.essay");
  return <Badge variant={type === "essay" ? "live" : "primary"}>{label}</Badge>;
}

/** Window state for a student-facing exam, computed from opens_at/closes_at. */
export function examWindowState(exam: Exam, now = new Date()): "notYet" | "open" | "closed" {
  if (exam.opens_at && new Date(exam.opens_at) > now) return "notYet";
  if (exam.closes_at && new Date(exam.closes_at) < now) return "closed";
  return "open";
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleString("ar-EG", { dateStyle: "medium", timeStyle: "short" });
}

/** datetime-local input value from an ISO string (local time, no seconds). */
export function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromLocalInput(v: string): string | null {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export const selectCls = "min-h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm";
export const textareaCls =
  "w-full rounded-lg border border-border bg-surface px-3 py-2 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
