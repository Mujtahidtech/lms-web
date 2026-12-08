"use client";
import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Search } from "lucide-react";
import { Button, Card, CardContent, Input } from "@/src/shared/ui";
import { fetchVerifications } from "@/src/entities/platform";
import { useFormatDate } from "@/src/shared/lib/format";
import { AdminSectionState } from "./admin-shell";
import { Pager, TenantStatusBadge, TenantTypeBadge } from "./admin-bits";

/**
 * Verification queue (FR-ADM-01): tenants in pending_verification, oldest
 * first (the backend orders by created_at), with type + name search filters
 * and server pagination from the envelope meta.
 */
export function AdminVerificationsPage() {
  const t = useTranslations("admin");
  const fmt = useFormatDate();
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [page, setPage] = useState(1);

  const q = useQuery({
    queryKey: ["platform", "verifications", { search, type, page }],
    queryFn: () => fetchVerifications({ search: search || undefined, type: type || undefined, page, per_page: 20 }),
    retry: false,
  });

  const rows = q.data?.data.verifications ?? [];
  const meta = q.data?.meta ?? {};

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t("verificationsTitle")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("verificationsSubtitle")}</p>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder={t("searchTenants")}
            aria-label={t("searchTenants")}
            className="ps-9"
          />
        </div>
        <select
          value={type}
          onChange={(e) => { setType(e.target.value); setPage(1); }}
          aria-label={t("filterType")}
          className="min-h-10 rounded-lg border border-border bg-surface px-3 text-sm outline-none focus:border-primary"
        >
          <option value="">{t("allTypes")}</option>
          <option value="center">{t("tenantType.center")}</option>
          <option value="solo">{t("tenantType.solo")}</option>
        </select>
      </div>

      {q.isLoading || q.isError ? (
        <AdminSectionState loading={q.isLoading} error={q.isError} onRetry={() => q.refetch()} />
      ) : rows.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center">
            <p className="font-semibold">{t("queueEmptyTitle")}</p>
            <p className="mt-1 text-sm text-muted-foreground">{t("queueEmptyHint")}</p>
          </CardContent>
        </Card>
      ) : (
        <>
          <ul className="space-y-3">
            {rows.map((tenant) => (
              <li key={tenant.id}>
                <Card>
                  <CardContent className="flex flex-wrap items-center gap-3 pt-5">
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <b className="truncate">{tenant.name}</b>
                        <TenantTypeBadge type={tenant.type} />
                        <TenantStatusBadge status={tenant.status} />
                      </span>
                      <span className="mt-1 block text-sm text-muted-foreground">
                        {tenant.owners.length > 0
                          ? tenant.owners.map((o) => `${o.name ?? "—"} · ${o.mobile ?? ""}`).join(" — ")
                          : t("noOwner")}
                        {" · "}{t("membersCount", { count: tenant.members_count })}
                        {" · "}{fmt(tenant.created_at)}
                      </span>
                    </span>
                    <Link href={`/admin/verifications/${tenant.id}`}>
                      <Button size="sm">{t("reviewCta")}</Button>
                    </Link>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
          <Pager page={meta.current_page ?? page} lastPage={meta.last_page ?? 1} total={meta.total} onPage={setPage} />
        </>
      )}
    </div>
  );
}
