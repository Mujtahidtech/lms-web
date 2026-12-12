"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Building, CircleDollarSign, ClipboardCheck, GraduationCap, Plus, Video } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle } from "@/src/shared/ui";
import { fetchPlatformDashboard } from "@/src/entities/platform";
import { formatCents } from "@/src/entities/payment";
import { AdminSectionState } from "./admin-shell";
import { TenantStatusBadge } from "./admin-bits";

function StatCard({ label, value, icon, sub }: { label: string; value: string; icon: React.ReactNode; sub?: string }) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 pt-5">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">{icon}</span>
        <span className="min-w-0">
          <span className="block text-xs text-muted-foreground">{label}</span>
          <b className="text-xl">{value}</b>
          {sub && <span className="block truncate text-xs text-muted-foreground">{sub}</span>}
        </span>
      </CardContent>
    </Card>
  );
}

function UsageBar({ used, limit, label }: { used: number; limit: number | null; label: string }) {
  const pct = limit && limit > 0 ? Math.min(100, (used / limit) * 100) : null;
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>{label}</span>
        <span dir="ltr">{used}{limit !== null ? ` / ${limit}` : ""}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-border" role="img" aria-label={label}>
        <div className="h-full rounded-full bg-primary" style={{ width: `${pct ?? 0}%` }} />
      </div>
    </div>
  );
}

/**
 * Platform dashboard (FR-ADM-05): every number comes from
 * GET /platform/dashboard — tenant counts by status, distinct active
 * students, THIS month's platform-payee revenue in cents, total live hours,
 * and per-plan subscription counts + usage. No time series exists on the
 * backend, so there are no invented charts — usage is shown as CSS bars
 * against the plan limits the API itself returns.
 */
export function AdminDashboardPage() {
  const t = useTranslations("admin");
  const q = useQuery({ queryKey: ["platform", "dashboard"], queryFn: fetchPlatformDashboard, retry: false });

  if (q.isLoading || q.isError) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">{t("dashboardTitle")}</h1>
        <AdminSectionState loading={q.isLoading} error={q.isError} onRetry={() => q.refetch()} />
      </div>
    );
  }

  const d = q.data!.dashboard;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t("dashboardTitle")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("dashboardSubtitle")}</p>
        </div>
        <Link href="/admin/tenants/new" className="ms-auto">
          <Button><Plus className="h-4 w-4" aria-hidden /> {t("newTenant")}</Button>
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t("statTenants")} value={String(d.tenants.total)} icon={<Building className="h-5 w-5" aria-hidden />} sub={t("statTenantsSub", { active: d.tenants.active })} />
        <StatCard label={t("statPending")} value={String(d.tenants.pending_verification)} icon={<ClipboardCheck className="h-5 w-5" aria-hidden />} />
        <StatCard label={t("statStudents")} value={String(d.active_students)} icon={<GraduationCap className="h-5 w-5" aria-hidden />} />
        <StatCard
          label={t("statRevenue")}
          value={`${formatCents(d.monthly_revenue_cents)} ${d.monthly_revenue_currency === "EGP" ? t("currency") : d.monthly_revenue_currency}`}
          icon={<CircleDollarSign className="h-5 w-5" aria-hidden />}
        />
        <StatCard label={t("statLiveHours")} value={String(d.live_hours)} icon={<Video className="h-5 w-5" aria-hidden />} />
        <StatCard label={t("statSuspended")} value={String(d.tenants.suspended)} icon={<Building className="h-5 w-5" aria-hidden />} />
        <StatCard label={t("statRejected")} value={String(d.tenants.rejected)} icon={<Building className="h-5 w-5" aria-hidden />} />
        {d.tenants.pending_verification > 0 && (
          <Card className="border-accent-live/50">
            <CardContent className="flex h-full flex-col justify-center gap-2 pt-5">
              <p className="text-sm font-semibold">{t("pendingCtaLine", { count: d.tenants.pending_verification })}</p>
              <Link href="/admin/verifications"><Button variant="live" size="sm">{t("pendingCta")}</Button></Link>
            </CardContent>
          </Card>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("tenantsByStatusTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {(["active", "pending_verification", "suspended", "rejected"] as const).map((s) => (
            <span key={s} className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-1.5 text-sm">
              <TenantStatusBadge status={s} /> <b>{d.tenants[s]}</b>
            </span>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("plansUsageTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          {d.plans.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noPlans")}</p>
          ) : (
            <ul className="divide-y divide-border">
              {d.plans.map((p) => (
                <li key={p.plan_id} className="space-y-2 py-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <b>{p.name}</b>
                    <span className="text-xs text-muted-foreground">{t("subscriptionsCount", { count: p.subscriptions_count })}</span>
                    {!p.is_active && <span className="text-xs text-accent-live">{t("planInactive")}</span>}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <UsageBar used={p.usage.students} limit={p.usage.max_students} label={t("usageStudents")} />
                    <UsageBar used={p.usage.live_hours_used} limit={p.usage.live_hours_limit} label={t("usageLiveHours")} />
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-xs text-muted-foreground">{t("plansUsageNote")}</p>
        </CardContent>
      </Card>
    </div>
  );
}
