"use client";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Building2, Check, ChevronDown } from "lucide-react";
import { Badge } from "@/src/shared/ui";
import { useSessionStore } from "@/src/shared/lib/store";
import { switchTenant, type TenantMembership } from "@/src/entities/tenant";

export function TenantSwitcher({ memberships, current }: { memberships: TenantMembership[]; current: TenantMembership | null }) {
  const t = useTranslations("shell");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const setTenantId = useSessionStore((s) => s.setTenantId);
  const qc = useQueryClient();

  if (!current) return null;

  const pick = async (m: TenantMembership) => {
    setOpen(false);
    if (m.id === current.id) return;
    setBusy(true);
    try {
      const res = await switchTenant(m.id);
      setTenantId(res.current_tenant_id);
    } catch {
      setTenantId(m.id);
    } finally {
      setBusy(false);
      qc.invalidateQueries();
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={busy}
        className="flex min-h-10 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-sm font-semibold hover:border-primary/50 disabled:opacity-60"
      >
        <Building2 className="h-4 w-4 text-primary" aria-hidden />
        <span className="max-w-40 truncate">{current.name}</span>
        {current.status === "pending_verification" && <Badge variant="primary">{t("pending")}</Badge>}
        <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden />
      </button>
      {open && (
        <>
          <button aria-hidden tabIndex={-1} className="fixed inset-0 z-10 cursor-default" onClick={() => setOpen(false)} />
          <ul role="listbox" aria-label={t("switchTenant")} className="absolute end-0 z-20 mt-2 w-72 overflow-hidden rounded-xl border border-border bg-surface shadow-xl">
            {memberships.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={m.id === current.id}
                  onClick={() => pick(m)}
                  className="flex w-full items-center gap-2 px-4 py-3 text-start text-sm hover:bg-background"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{m.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {t(`type.${m.type}`)} · {t(`role.${m.role ?? "member"}`)}
                    </span>
                  </span>
                  <span className="ms-auto flex items-center gap-2">
                    {m.status !== "active" && <Badge variant="outline">{t(`status.${m.status}`)}</Badge>}
                    {m.id === current.id && <Check className="h-4 w-4 text-accent-teal" aria-hidden />}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
