"use client";
import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Ban, CalendarClock, Eye, Plus, RefreshCw, Search, Wallet } from "lucide-react";
import { Button, Card, CardContent, Input, Modal } from "@/src/shared/ui";
import {
  changePlatformTenantPlan,
  extendPlatformTenantTrial,
  fetchPlatformTenants,
  reactivatePlatformTenant,
  suspendPlatformTenant,
  type PlatformTenant,
} from "@/src/entities/platform";
import { fetchPlans } from "@/src/entities/payment";
import { useFormatDate } from "@/src/shared/lib/format";
import { AdminSectionState } from "./admin-shell";
import { Pager, TenantStatusBadge, TenantTypeBadge, useAdminError } from "./admin-bits";

type Action = { kind: "suspend" | "reactivate" | "plan" | "trial"; tenant: PlatformTenant } | null;

/**
 * Tenant administration (FR-ADM-02): server-filtered/paginated list with
 * the four real write endpoints — suspend, reactivate, change-plan and
 * extend-trial. All are platform_admin-only on the backend; support gets
 * the translated read-only 403.
 */
export function AdminTenantsPage() {
  const t = useTranslations("admin");
  const tc = useTranslations("common");
  const fmt = useFormatDate();
  const qc = useQueryClient();
  const adminError = useAdminError();

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const [page, setPage] = useState(1);
  const [action, setAction] = useState<Action>(null);
  const [planId, setPlanId] = useState("");
  const [days, setDays] = useState("14");
  const [error, setError] = useState<string | null>(null);

  const q = useQuery({
    queryKey: ["platform", "tenants", { search, status, type, page }],
    queryFn: () => fetchPlatformTenants({ search: search || undefined, status: status || undefined, type: type || undefined, page, per_page: 20 }),
    retry: false,
  });
  const plansQ = useQuery({ queryKey: ["billing", "plans"], queryFn: fetchPlans, retry: false });
  const planName = (id: string | null | undefined) => (plansQ.data?.plans ?? []).find((p) => p.id === id)?.name ?? id ?? "—";

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["platform", "tenants"] });
    qc.invalidateQueries({ queryKey: ["platform", "dashboard"] });
  };

  const act = useMutation({
    mutationFn: async () => {
      if (!action) throw new Error("no action");
      const id = action.tenant.id;
      if (action.kind === "suspend") return suspendPlatformTenant(id);
      if (action.kind === "reactivate") return reactivatePlatformTenant(id);
      if (action.kind === "plan") return changePlatformTenantPlan(id, planId);
      return extendPlatformTenantTrial(id, Number(days), planId || undefined);
    },
    onSuccess: () => {
      setAction(null);
      invalidate();
    },
    onError: (e) => setError(adminError(e)),
  });

  const rows = q.data?.data.tenants ?? [];
  const meta = q.data?.meta ?? {};

  const openAction = (a: NonNullable<Action>) => {
    setError(null);
    setPlanId(a.tenant.subscription?.plan_id ?? "");
    setDays("14");
    setAction(a);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t("tenantsTitle")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("tenantsSubtitle")}</p>
        </div>
        <Link href="/admin/tenants/new" className="ms-auto">
          <Button><Plus className="h-4 w-4" aria-hidden /> {t("newTenant")}</Button>
        </Link>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder={t("searchTenants")} aria-label={t("searchTenants")} className="ps-9" />
        </div>
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label={t("filterStatus")} className="min-h-10 rounded-lg border border-border bg-surface px-3 text-sm outline-none focus:border-primary">
          <option value="">{t("allStatuses")}</option>
          <option value="active">{t("tenantStatus.active")}</option>
          <option value="pending_verification">{t("tenantStatus.pending_verification")}</option>
          <option value="suspended">{t("tenantStatus.suspended")}</option>
          <option value="rejected">{t("tenantStatus.rejected")}</option>
        </select>
        <select value={type} onChange={(e) => { setType(e.target.value); setPage(1); }} aria-label={t("filterType")} className="min-h-10 rounded-lg border border-border bg-surface px-3 text-sm outline-none focus:border-primary">
          <option value="">{t("allTypes")}</option>
          <option value="center">{t("tenantType.center")}</option>
          <option value="solo">{t("tenantType.solo")}</option>
        </select>
      </div>

      {q.isLoading || q.isError ? (
        <AdminSectionState loading={q.isLoading} error={q.isError} onRetry={() => q.refetch()} />
      ) : rows.length === 0 ? (
        <Card><CardContent className="py-10 text-center text-muted-foreground">{t("tenantsEmpty")}</CardContent></Card>
      ) : (
        <>
          <div className="space-y-3">
            {rows.map((tenant) => (
              <Card key={tenant.id}>
                <CardContent className="space-y-3 pt-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/admin/tenants/${tenant.id}`} className="font-bold hover:text-primary hover:underline">{tenant.name}</Link>
                    <TenantTypeBadge type={tenant.type} />
                    <TenantStatusBadge status={tenant.status} />
                    <span className="ms-auto text-xs text-muted-foreground">{fmt(tenant.created_at)}</span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {t("membersCount", { count: tenant.members_count })} · {t("studentsCount", { count: tenant.students_count })}
                    {" · "}{t("currentPlan")}: <b className="text-foreground">{tenant.subscription ? planName(tenant.subscription.plan_id) : t("noSubscription")}</b>
                    {tenant.subscription && (
                      <>
                        {" · "}{t(`subStatus.${tenant.subscription.status}` as "subStatus.active")}
                        {tenant.subscription.trial_ends_at && <> · {t("trialEnds")}: {fmt(tenant.subscription.trial_ends_at)}</>}
                        {tenant.subscription.ends_at && <> · {t("subEnds")}: {fmt(tenant.subscription.ends_at)}</>}
                      </>
                    )}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Link href={`/admin/tenants/${tenant.id}`}>
                      <Button size="sm" variant="outline"><Eye className="h-4 w-4" aria-hidden /> {t("viewTenant")}</Button>
                    </Link>
                    {tenant.status === "suspended" ? (
                      <Button size="sm" variant="outline" onClick={() => openAction({ kind: "reactivate", tenant })}>
                        <RefreshCw className="h-4 w-4" aria-hidden /> {t("reactivate")}
                      </Button>
                    ) : tenant.status === "active" ? (
                      <Button size="sm" variant="outline" onClick={() => openAction({ kind: "suspend", tenant })}>
                        <Ban className="h-4 w-4" aria-hidden /> {t("suspend")}
                      </Button>
                    ) : null}
                    <Button size="sm" variant="outline" onClick={() => openAction({ kind: "plan", tenant })}>
                      <Wallet className="h-4 w-4" aria-hidden /> {t("changePlan")}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => openAction({ kind: "trial", tenant })}>
                      <CalendarClock className="h-4 w-4" aria-hidden /> {t("extendTrial")}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          <Pager page={meta.current_page ?? page} lastPage={meta.last_page ?? 1} total={meta.total} onPage={setPage} />
        </>
      )}

      <Modal
        open={!!action}
        onClose={() => setAction(null)}
        title={action ? t(`actionTitle.${action.kind}` as "actionTitle.suspend") : ""}
      >
        {action && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              {t(`actionHint.${action.kind}` as "actionHint.suspend", { name: action.tenant.name })}
            </p>
            {(action.kind === "plan" || action.kind === "trial") && (
              <div>
                <label htmlFor="tenant-action-plan" className="mb-1 block text-sm font-semibold">
                  {t("planLabel")}{action.kind === "trial" && ` (${t("optional")})`}
                </label>
                <select
                  id="tenant-action-plan"
                  value={planId}
                  onChange={(e) => setPlanId(e.target.value)}
                  className="min-h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary"
                >
                  <option value="">{action.kind === "trial" ? t("keepPlan") : t("planDefault")}</option>
                  {(plansQ.data?.plans ?? []).map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>
            )}
            {action.kind === "trial" && (
              <div>
                <label htmlFor="tenant-action-days" className="mb-1 block text-sm font-semibold">{t("trialDaysLabel")}</label>
                <Input id="tenant-action-days" type="number" min={1} max={365} value={days} onChange={(e) => setDays(e.target.value)} dir="ltr" />
              </div>
            )}
            {error && <p role="alert" className="text-sm text-accent-live">{error}</p>}
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setAction(null)}>{tc("cancel")}</Button>
              <Button
                className="flex-1"
                variant={action.kind === "suspend" ? "live" : "primary"}
                disabled={act.isPending || (action.kind === "plan" && !planId)}
                onClick={() => act.mutate()}
              >
                {act.isPending ? t("deciding") : t(`actionTitle.${action.kind}` as "actionTitle.suspend")}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
