"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ArrowRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/src/shared/ui";
import { useFormatDate } from "@/src/shared/lib/format";
import { fetchPlatformTenant } from "@/src/entities/platform";
import { AdminSectionState } from "./admin-shell";
import { TenantStatusBadge, TenantTypeBadge } from "./admin-bits";

/** One tenant as the platform sees it: summary, members and subscription history. */
export function AdminTenantDetailPage({ tenantId }: { tenantId: string }) {
  const t = useTranslations("admin");
  const fmt = useFormatDate();
  const q = useQuery({
    queryKey: ["platform", "tenants", tenantId],
    queryFn: () => fetchPlatformTenant(tenantId),
    enabled: !!tenantId,
    retry: false,
  });

  const back = (
    <Link href="/admin/tenants" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
      <ArrowRight className="h-4 w-4 ltr:rotate-180" aria-hidden /> {t("backToTenants")}
    </Link>
  );

  if (q.isLoading || q.isError || !q.data) {
    return (
      <div className="space-y-4">
        {back}
        <AdminSectionState loading={q.isLoading} error={q.isError || (!q.isLoading && !q.data)} onRetry={() => q.refetch()} />
      </div>
    );
  }

  const { tenant, members, subscriptions } = q.data;
  const th = "px-3 py-2 text-start font-semibold text-muted-foreground";
  const td = "px-3 py-2";

  return (
    <div className="space-y-6">
      <div>
        {back}
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold">{tenant.name}</h1>
          <TenantTypeBadge type={tenant.type} />
          <TenantStatusBadge status={tenant.status} />
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          {tenant.subdomain && <>{t("subdomainLabel")}: <span dir="ltr">{tenant.subdomain}</span> · </>}
          {tenant.address && <>{tenant.address} · </>}
          {t("membersCount", { count: tenant.members_count })} · {t("studentsCount", { count: tenant.students_count })}
          {tenant.created_at && <> · {fmt(tenant.created_at)}</>}
        </p>
      </div>

      <Card>
        <CardHeader><CardTitle>{t("membersTitle")}</CardTitle></CardHeader>
        <CardContent>
          {members.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noMembers")}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-border">
                  <th className={th}>{t("colMember")}</th><th className={th}>{t("colMobile")}</th><th className={th}>{t("colRole")}</th><th className={th}>{t("colJoined")}</th>
                </tr></thead>
                <tbody>
                  {members.map((m) => (
                    <tr key={m.user_id} className="border-b border-border last:border-0">
                      <td className={`${td} font-semibold`}>{m.name ?? "—"}</td>
                      <td className={td} dir="ltr">{m.mobile ?? "—"}</td>
                      <td className={td}>{t(`memberRole.${m.role}` as "memberRole.owner")}</td>
                      <td className={td}>{m.joined_at ? fmt(m.joined_at) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>{t("subscriptionsTitle")}</CardTitle></CardHeader>
        <CardContent>
          {subscriptions.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noSubscriptions")}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-border">
                  <th className={th}>{t("colPlan")}</th><th className={th}>{t("colStatus")}</th><th className={th}>{t("colPeriod")}</th>
                </tr></thead>
                <tbody>
                  {subscriptions.map((s) => (
                    <tr key={s.id} className="border-b border-border last:border-0">
                      <td className={`${td} font-semibold`}>{s.plan_name ?? "—"}</td>
                      <td className={td}>{t(`subStatus.${s.status}` as "subStatus.active")}</td>
                      <td className={td}>
                        {s.starts_at ? fmt(s.starts_at) : "—"} – {s.trial_ends_at ? fmt(s.trial_ends_at) : s.ends_at ? fmt(s.ends_at) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
