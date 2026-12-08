"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Skeleton } from "@/src/shared/ui";
import type { ApiError } from "@/src/shared/api";
import { useSessionStore } from "@/src/shared/lib/store";
import {
  createSubscriptionOrder, fetchPlans, fetchSubscription, formatCents,
  type Plan, type Subscription,
} from "@/src/entities/payment";
import { SubscriptionStatusBadge, useFmtDate } from "./billing-bits";

/** Current platform subscription + plans with subscribe / renew / upgrade.
 *  Buying creates a REAL pending order (POST /billing/subscription/orders)
 *  and continues to the order page for checkout — nothing is activated here;
 *  activation happens only after the gateway's signed webhook confirms. */
export function SubscriptionTab() {
  const t = useTranslations("billing");
  const tc = useTranslations("common");
  const router = useRouter();
  const tenantId = useSessionStore((s) => s.tenantId);
  const [period, setPeriod] = useState<"monthly" | "yearly">("monthly");
  const [error, setError] = useState<string | null>(null);

  const subQ = useQuery({ queryKey: ["billing", "subscription", tenantId], queryFn: fetchSubscription, retry: false });
  const plansQ = useQuery({ queryKey: ["billing", "plans"], queryFn: fetchPlans, retry: false });

  const buyMut = useMutation({
    mutationFn: (plan: Plan) => createSubscriptionOrder(plan.id, period),
    onSuccess: (res) => router.push(`/app/billing/orders/${res.order.id}`),
    onError: (e) => {
      const err = e as unknown as ApiError;
      setError(err?.code === "PLAN_NOT_AVAILABLE" ? t("errors.PLAN_NOT_AVAILABLE") : err?.code === "FORBIDDEN" ? t("errors.ownerOnly") : err?.message || tc("connectionError"));
    },
  });

  const sub = subQ.data?.subscription ?? null;
  const plans = plansQ.data?.plans ?? [];
  const currentPlan = sub ? plans.find((p) => p.id === sub.plan_id) : undefined;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader><CardTitle>{t("currentSubscription")}</CardTitle></CardHeader>
        <CardContent>
          {subQ.isLoading ? <Skeleton className="h-16 w-full" /> : subQ.isError ? (
            <p className="text-sm text-muted-foreground">{tc("connectionError")}</p>
          ) : !sub ? (
            <p className="text-sm text-muted-foreground">{t("noSubscriptionYet")}</p>
          ) : (
            <SubscriptionDetails sub={sub} planName={currentPlan?.name} />
          )}
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-xl font-bold">{t("plansTitle")}</h2>
        <div className="ms-auto inline-flex rounded-lg border border-border p-1" role="group" aria-label={t("periodLabel")}>
          {(["monthly", "yearly"] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              aria-pressed={period === p}
              className={`min-h-9 rounded-md px-4 text-sm font-semibold ${period === p ? "bg-primary text-white" : "text-muted-foreground"}`}
            >
              {t(`period.${p}`)}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="text-sm text-accent-live" role="alert">{error}</p>}

      {plansQ.isLoading ? (
        <div className="grid gap-4 md:grid-cols-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-56 rounded-2xl" />)}</div>
      ) : plansQ.isError ? (
        <Card><CardContent className="space-y-3 py-6 text-center">
          <p className="text-sm text-muted-foreground">{tc("connectionError")}</p>
          <Button variant="outline" onClick={() => plansQ.refetch()}>{tc("tryAgain")}</Button>
        </CardContent></Card>
      ) : plans.length === 0 ? (
        <Card><CardContent className="py-6 text-center text-sm text-muted-foreground">{t("noPlans")}</CardContent></Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {plans.map((plan) => (
            <PlanCard
              key={plan.id}
              plan={plan}
              period={period}
              isCurrent={!!sub && sub.plan_id === plan.id}
              hasSub={!!sub}
              pending={buyMut.isPending}
              onBuy={() => { setError(null); buyMut.mutate(plan); }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function SubscriptionDetails({ sub, planName }: { sub: Subscription; planName?: string }) {
  const t = useTranslations("billing");
  const fmt = useFmtDate();
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
      <span className="flex items-center gap-2">
        <span className="text-lg font-bold">{planName ?? "—"}</span>
        <SubscriptionStatusBadge status={sub.status} />
      </span>
      {sub.starts_at && <span className="text-sm text-muted-foreground">{t("subStarts")}: {fmt(sub.starts_at)}</span>}
      {sub.ends_at && <span className="text-sm text-muted-foreground">{t("subEnds")}: {fmt(sub.ends_at)}</span>}
      {sub.trial_ends_at && <span className="text-sm text-muted-foreground">{t("trialEnds")}: {fmt(sub.trial_ends_at)}</span>}
      {(sub.status === "past_due" || sub.status === "cancelled" || sub.status === "expired") && (
        <span className="text-sm font-semibold text-accent-live">{t("renewHint")}</span>
      )}
    </div>
  );
}

function PlanCard({ plan, period, isCurrent, hasSub, pending, onBuy }: {
  plan: Plan; period: "monthly" | "yearly"; isCurrent: boolean; hasSub: boolean; pending: boolean; onBuy: () => void;
}) {
  const t = useTranslations("billing");
  const price = period === "yearly" ? plan.yearly_price_cents : plan.price_cents;
  const limits: { label: string; value: number }[] = [];
  if (plan.limits?.max_students != null) limits.push({ label: t("limitStudents"), value: plan.limits.max_students });
  if (plan.limits?.max_teachers != null) limits.push({ label: t("limitTeachers"), value: plan.limits.max_teachers });
  if (plan.limits?.live_hours != null) limits.push({ label: t("limitLiveHours"), value: plan.limits.live_hours });
  if (plan.limits?.grace_days != null) limits.push({ label: t("limitGraceDays"), value: plan.limits.grace_days });

  return (
    <Card className={isCurrent ? "border-primary" : undefined}>
      <CardContent className="flex h-full flex-col gap-3 py-5">
        <span className="flex items-center gap-2">
          <span className="text-lg font-bold">{plan.name}</span>
          {isCurrent && <Badge variant="teal">{t("currentPlan")}</Badge>}
        </span>
        {plan.description && <p className="text-sm text-muted-foreground">{plan.description}</p>}
        <p className="flex items-baseline gap-1">
          <span className="text-3xl font-bold text-primary">{formatCents(price)}</span>
          <span className="text-sm text-muted-foreground">{t("currency")} / {t(`period.${period}`)}</span>
        </p>
        {limits.length > 0 && (
          <ul className="space-y-1 text-sm text-muted-foreground">
            {limits.map((l) => (
              <li key={l.label} className="flex justify-between gap-2"><span>{l.label}</span><span className="font-semibold text-foreground">{l.value}</span></li>
            ))}
          </ul>
        )}
        <Button className="mt-auto w-full" variant={isCurrent ? "outline" : "primary"} disabled={pending} onClick={onBuy}>
          {pending ? t("processing") : isCurrent ? t("renew") : hasSub ? t("upgrade") : t("subscribeNow")}
        </Button>
      </CardContent>
    </Card>
  );
}
