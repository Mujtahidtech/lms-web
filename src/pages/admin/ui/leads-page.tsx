"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Card, CardContent } from "@/src/shared/ui";
import { LEAD_STATUSES, fetchPlatformLeads, updatePlatformLeadStatus, type LeadStatus } from "@/src/entities/platform";
import { useFormatDate } from "@/src/shared/lib/format";
import { AdminSectionState } from "./admin-shell";
import { Pager, useAdminError } from "./admin-bits";

/**
 * Demo leads (FR-ADM-04): the landing form's submissions
 * (POST /platform/leads, public) administered here — filter by status and
 * move each lead through new → contacted → converted / closed via
 * PATCH /platform/leads/{id}/status (platform_admin only).
 */
export function AdminLeadsPage() {
  const t = useTranslations("admin");
  const fmt = useFormatDate();
  const qc = useQueryClient();
  const adminError = useAdminError();
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);

  const q = useQuery({
    queryKey: ["platform", "leads", { status, page }],
    queryFn: () => fetchPlatformLeads({ status: status || undefined, page, per_page: 20 }),
    retry: false,
  });

  const setLeadStatus = useMutation({
    mutationFn: ({ id, status: s }: { id: string; status: LeadStatus }) => updatePlatformLeadStatus(id, s),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["platform", "leads"] }),
    onError: (e) => setError(adminError(e)),
  });

  const rows = q.data?.data.leads ?? [];
  const meta = q.data?.meta ?? {};

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t("leadsTitle")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("leadsSubtitle")}</p>
      </div>

      <div role="tablist" aria-label={t("leadsTitle")} className="flex flex-wrap gap-2">
        {["", ...LEAD_STATUSES].map((s) => (
          <button
            key={s || "all"}
            role="tab"
            aria-selected={status === s}
            onClick={() => { setStatus(s); setPage(1); }}
            className={`min-h-10 rounded-full px-4 text-sm font-semibold ${
              status === s ? "bg-primary text-white" : "border border-border bg-surface text-muted-foreground"
            }`}
          >
            {s === "" ? t("allStatuses") : t(`leadStatus.${s}` as "leadStatus.new")}
          </button>
        ))}
      </div>

      {error && <p role="alert" className="text-sm text-accent-live">{error}</p>}

      {q.isLoading || q.isError ? (
        <AdminSectionState loading={q.isLoading} error={q.isError} onRetry={() => q.refetch()} />
      ) : rows.length === 0 ? (
        <Card><CardContent className="py-10 text-center text-muted-foreground">{t("leadsEmpty")}</CardContent></Card>
      ) : (
        <>
          <div className="space-y-3">
            {rows.map((lead) => (
              <Card key={lead.id}>
                <CardContent className="flex flex-wrap items-center gap-3 pt-5">
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <b>{lead.name}</b>
                      {lead.type && <span className="text-xs text-muted-foreground">({lead.type})</span>}
                      <span className="text-xs text-muted-foreground">{fmt(lead.created_at)}</span>
                    </span>
                    <span className="mt-0.5 block text-sm text-muted-foreground">
                      <span dir="ltr">{lead.mobile}</span>
                      {lead.email && <> · <span dir="ltr">{lead.email}</span></>}
                    </span>
                    {lead.message && <span className="mt-1 block text-sm">{lead.message}</span>}
                  </span>
                  <label className="flex items-center gap-2 text-sm">
                    <span className="text-muted-foreground">{t("leadStatusLabel")}</span>
                    <select
                      value={lead.status}
                      disabled={setLeadStatus.isPending}
                      onChange={(e) => {
                        setError(null);
                        setLeadStatus.mutate({ id: lead.id, status: e.target.value as LeadStatus });
                      }}
                      className="min-h-10 rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary"
                    >
                      {LEAD_STATUSES.map((s) => (
                        <option key={s} value={s}>{t(`leadStatus.${s}` as "leadStatus.new")}</option>
                      ))}
                    </select>
                  </label>
                </CardContent>
              </Card>
            ))}
          </div>
          <Pager page={meta.current_page ?? page} lastPage={meta.last_page ?? 1} total={meta.total} onPage={setPage} />
        </>
      )}
    </div>
  );
}
