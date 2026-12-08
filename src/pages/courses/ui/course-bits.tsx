"use client";
import { useTranslations } from "next-intl";
import { Badge } from "@/src/shared/ui";
import { formatPriceCents, type Course } from "@/src/entities/course";

export function CourseStatusBadge({ status }: { status: string }) {
  const t = useTranslations("courses");
  const variant = status === "published" ? "teal" : status === "archived" ? "outline" : "primary";
  return <Badge variant={variant}>{t(`status.${status}` as "status.draft")}</Badge>;
}

export function PriceText({ course }: { course: Pick<Course, "price_cents" | "pricing_type"> }) {
  const t = useTranslations("courses");
  if (course.pricing_type === "free" || !course.price_cents) return <span>{t("free")}</span>;
  return (
    <span>
      {formatPriceCents(course.price_cents)} {t("currency")}
      <span className="block text-xs font-normal text-muted-foreground">{t(`pricing.${course.pricing_type}` as "pricing.bundle")}</span>
    </span>
  );
}

export function ProgressBar({ percentage }: { percentage: number }) {
  const pct = Math.max(0, Math.min(100, Math.round(percentage)));
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-border" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-accent-teal transition-all" style={{ width: `${pct}%` }} />
    </div>
  );
}
