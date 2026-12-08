"use client";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/src/shared/ui";
import { formatCents, type Order } from "@/src/entities/payment";

/** Money display — the amount ALWAYS derives from integer cents (÷100). */
export function Money({ cents, currency }: { cents: number; currency?: string | null }) {
  const t = useTranslations("billing");
  return (
    <span className="whitespace-nowrap font-semibold">
      {formatCents(cents)} {currency === "EGP" || !currency ? t("currency") : currency}
    </span>
  );
}

export function fmtDate(iso: string | null, locale: string, withTime = false): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", {
    dateStyle: "medium",
    ...(withTime ? { timeStyle: "short" } : {}),
    timeZone: "Africa/Cairo",
  }).format(new Date(iso));
}

export function useFmtDate(withTime = false) {
  const locale = useLocale();
  return (iso: string | null) => fmtDate(iso, locale, withTime);
}

export function OrderStatusBadge({ status }: { status: string }) {
  const t = useTranslations("billing");
  const variant = status === "paid" ? "teal" : status === "failed" ? "live" : "primary";
  return <Badge variant={variant}>{t(`orderStatus.${status}` as "orderStatus.pending")}</Badge>;
}

export function PaymentStatusBadge({ status }: { status: string }) {
  const t = useTranslations("billing");
  const variant = status === "paid" ? "teal" : status === "failed" ? "live" : "outline";
  return <Badge variant={variant}>{t(`paymentStatus.${status}` as "paymentStatus.pending")}</Badge>;
}

export function SubscriptionStatusBadge({ status }: { status: string }) {
  const t = useTranslations("billing");
  const variant = status === "active" || status === "trialing" ? "teal" : status === "past_due" ? "live" : "outline";
  return <Badge variant={variant}>{t(`subStatus.${status}` as "subStatus.active")}</Badge>;
}

/** Human label for what an order pays for. */
export function PurposeText({ order }: { order: Pick<Order, "purpose" | "billing_period"> }) {
  const t = useTranslations("billing");
  if (order.purpose === "platform_subscription") {
    return <span>{t("purpose.platform_subscription")}{order.billing_period ? ` · ${t(`period.${order.billing_period}` as "period.monthly")}` : ""}</span>;
  }
  return <span>{t(`purpose.${order.purpose}` as "purpose.course_enrollment")}</span>;
}

export function PayeeText({ order, tenantName }: { order: Pick<Order, "payee_type">; tenantName?: string | null }) {
  const t = useTranslations("billing");
  if (order.payee_type === "platform") return <span>{t("payeePlatform")}</span>;
  return <span>{tenantName ?? t("payeeTenant")}</span>;
}

export function MethodText({ method }: { method: string }) {
  const t = useTranslations("billing");
  return <span>{t(`method.${method}` as "method.card")}</span>;
}
