"use client";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Badge, Button } from "@/src/shared/ui";
import type { ApiError } from "@/src/shared/api";

/**
 * Error text for admin actions: a 403 on a WRITE almost always means the
 * signed-in staff account is platform_support (read-only) — the backend
 * message says exactly that, and the UI translates it instead of leaking
 * the raw English. Reads that 403 are the shell's concern, not this one.
 */
export function useAdminError() {
  const t = useTranslations("admin");
  const tc = useTranslations("common");
  return (e: unknown): string => {
    const err = e as ApiError | null;
    if (!err || typeof err !== "object" || !("status" in err)) return tc("connectionError");
    if (err.status === 403) return t("errors.supportReadOnly");
    if (err.status === 422 && err.errors && typeof err.errors === "object" && !Array.isArray(err.errors)) {
      for (const msgs of Object.values(err.errors as Record<string, unknown>)) {
        if (Array.isArray(msgs) && msgs.length) return String(msgs[0]);
      }
    }
    return err.message || tc("connectionError");
  };
}

export function TenantStatusBadge({ status }: { status: string }) {
  const t = useTranslations("admin");
  const variant =
    status === "active" ? "teal" : status === "pending_verification" ? "primary" : status === "suspended" ? "live" : "outline";
  return <Badge variant={variant}>{t(`tenantStatus.${status}` as "tenantStatus.active")}</Badge>;
}

export function TenantTypeBadge({ type }: { type: string }) {
  const t = useTranslations("admin");
  return <Badge variant="outline">{t(`tenantType.${type}` as "tenantType.center")}</Badge>;
}

/** Simple server-pagination pager driven by the envelope meta. */
export function Pager({
  page,
  lastPage,
  total,
  onPage,
}: {
  page: number;
  lastPage: number;
  total?: number;
  onPage: (p: number) => void;
}) {
  const t = useTranslations("admin");
  if (lastPage <= 1) {
    return total !== undefined ? <p className="text-xs text-muted-foreground">{t("totalCount", { count: total })}</p> : null;
  }
  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        <ChevronRight className="h-4 w-4 rtl:rotate-180" aria-hidden /> {t("prevPage")}
      </Button>
      <span className="text-sm text-muted-foreground">{t("pageOf", { page, last: lastPage })}</span>
      <Button variant="outline" size="sm" disabled={page >= lastPage} onClick={() => onPage(page + 1)}>
        {t("nextPage")} <ChevronLeft className="h-4 w-4 rtl:rotate-180" aria-hidden />
      </Button>
      {total !== undefined && <span className="ms-auto text-xs text-muted-foreground">{t("totalCount", { count: total })}</span>}
    </div>
  );
}
