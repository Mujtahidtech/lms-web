"use client";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Info } from "lucide-react";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/src/shared/ui";
import { fetchPlatformDashboard } from "@/src/entities/platform";
import { fetchPlans, formatCents, type PlanLimits } from "@/src/entities/payment";
import { AdminSectionState } from "./admin-shell";

function LimitLine({ label, value }: { label: string; value: number | null | undefined }) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-muted-foreground">{label}</span>
      <b dir="ltr">{value === null || value === undefined ? "∞" : value}</b>
    </div>
  );
}

function limitsOf(limits: PlanLimits | null): PlanLimits {
  return limits ?? {};
}

/**
 * Platform plans (FR-ADM-03): READ-ONLY by contract — the backend has no
 * platform plan CRUD endpoints. Prices/limits come from GET /billing/plans
 * and subscription counts + usage from GET /platform/dashboard; assigning a
 * plan to a tenant happens per-tenant (change-plan on the Tenants screen
 * and in the verification decision). The screen says this plainly instead
 * of faking edit controls that would 404.
 */
export function AdminPlansPage() {
  const t = useTranslations("admin");
  const plansQ = useQuery({ queryKey: ["billing", "plans"], queryFn: fetchPlans, retry: false });
  const dashQ = useQuery({ queryKey: ["platform", "dashboard"], queryFn: fetchPlatformDashboard, retry: false });

  const usageByPlan = new Map((dashQ.data?.dashboard.plans ?? []).map((p) => [p.plan_id, p]));
  const plans = plansQ.data?.plans ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t("plansTitle")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("plansSubtitle")}</p>
      </div>

      <p className="flex items-start gap-2 rounded-xl border border-border bg-surface px-4 py-3 text-sm">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden /> {t("plansReadOnlyNote")}
      </p>

      {plansQ.isLoading || plansQ.isError ? (
        <AdminSectionState loading={plansQ.isLoading} error={plansQ.isError} onRetry={() => plansQ.refetch()} />
      ) : plans.length === 0 ? (
        <Card><CardContent className="py-10 text-center text-muted-foreground">{t("noPlans")}</CardContent></Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {plans.map((plan) => {
            const limits = limitsOf(plan.limits);
            const usage = usageByPlan.get(plan.id);
            return (
              <Card key={plan.id}>
                <CardHeader>
                  <CardTitle className="flex flex-wrap items-center gap-2">
                    {plan.name}
                    {plan.is_active ? <Badge variant="teal">{t("planActive")}</Badge> : <Badge variant="live">{t("planInactive")}</Badge>}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {plan.description && <p className="text-sm text-muted-foreground">{plan.description}</p>}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-background p-3 text-center">
                      <p className="text-xs text-muted-foreground">{t("priceMonthly")}</p>
                      <p className="text-lg font-bold">{formatCents(plan.price_cents)} {t("currency")}</p>
                    </div>
                    <div className="rounded-xl bg-background p-3 text-center">
                      <p className="text-xs text-muted-foreground">{t("priceYearly")}</p>
                      <p className="text-lg font-bold">{formatCents(plan.yearly_price_cents)} {t("currency")}</p>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <LimitLine label={t("limitStudents")} value={limits.max_students} />
                    <LimitLine label={t("limitTeachers")} value={limits.max_teachers} />
                    <LimitLine label={t("limitLiveHours")} value={limits.live_hours} />
                    <LimitLine label={t("limitGraceDays")} value={limits.grace_days} />
                  </div>
                  {usage && (
                    <p className="border-t border-border pt-2 text-xs text-muted-foreground">
                      {t("subscriptionsCount", { count: usage.subscriptions_count })}
                    </p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
