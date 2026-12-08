"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Bell, LogOut, Menu, Search, Settings } from "lucide-react";
import { apiGet } from "@/src/shared/api";
import { useSessionStore } from "@/src/shared/lib/store";
import { logoutUser } from "@/src/features/auth";
import { TenantSwitcher } from "@/src/widgets/tenant-switcher";
import { LocaleToggle, ThemeToggle } from "./toggles";
import type { TenantMembership } from "@/src/entities/tenant";

export function AppHeader({
  locale, memberships, current, onMenu,
}: {
  locale: string;
  memberships: TenantMembership[];
  current: TenantMembership | null;
  onMenu: () => void;
}) {
  const t = useTranslations("shell");
  const router = useRouter();
  const user = useSessionStore((s) => s.user);
  const clear = useSessionStore((s) => s.clear);
  const [menuOpen, setMenuOpen] = useState(false);

  const unread = useQuery({
    queryKey: ["notifications", "unread-count"],
    queryFn: () => apiGet<{ unread_count: number }>("/notifications/unread-count"),
    staleTime: 30_000,
    retry: false,
  });
  const count = unread.data?.unread_count ?? 0;

  const logout = async () => {
    try { await logoutUser(); } catch {}
    clear();
    router.push("/");
  };

  return (
    <header className="sticky top-0 z-20 border-b border-border bg-surface/95 backdrop-blur">
      <div className="flex items-center gap-2 px-4 py-3 sm:gap-3 sm:px-6">
        <button type="button" className="rounded-lg p-2 hover:bg-background lg:hidden" onClick={onMenu} aria-label={t("nav.open")}>
          <Menu className="h-5 w-5" aria-hidden />
        </button>

        <form className="relative hidden max-w-xs flex-1 sm:block" role="search" onSubmit={(e) => e.preventDefault()}>
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="search"
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchPlaceholder")}
            className="min-h-10 w-full rounded-lg border border-border bg-background ps-9 pe-3 text-sm outline-none focus:border-primary"
          />
        </form>

        <span className="ms-auto flex items-center gap-2 sm:gap-3">
          <TenantSwitcher memberships={memberships} current={current} />

          <Link
            href="/app/notifications"
            className="relative rounded-lg border border-border p-2.5 hover:border-primary/50"
            aria-label={count > 0 ? `${t("notifications")} (${count})` : t("notifications")}
          >
            <Bell className="h-5 w-5" aria-hidden />
            {count > 0 && (
              <span className="absolute -end-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent-live px-1 text-[11px] font-bold text-white">
                {count > 99 ? "99+" : count}
              </span>
            )}
          </Link>

          <LocaleToggle locale={locale} />
          <ThemeToggle />

          <span className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className="flex items-center gap-2 rounded-lg border border-border py-1.5 pe-3 ps-1.5 hover:border-primary/50"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary font-bold text-primary-foreground" aria-hidden>
                {(user?.name ?? "?").trim().charAt(0)}
              </span>
              <span className="hidden max-w-32 truncate text-sm font-semibold md:block">{user?.name ?? ""}</span>
            </button>
            {menuOpen && (
              <>
                <button aria-hidden tabIndex={-1} className="fixed inset-0 z-10 cursor-default" onClick={() => setMenuOpen(false)} />
                <span role="menu" className="absolute end-0 z-20 mt-2 block w-56 overflow-hidden rounded-xl border border-border bg-surface shadow-xl">
                  <span className="block border-b border-border px-4 py-3">
                    <span className="block truncate text-sm font-bold">{user?.name}</span>
                    <span className="block truncate text-xs text-muted-foreground" dir="ltr">{user?.mobile}</span>
                  </span>
                  <Link href="/app/settings" role="menuitem" className="flex items-center gap-2 px-4 py-3 text-sm hover:bg-background" onClick={() => setMenuOpen(false)}>
                    <Settings className="h-4 w-4" aria-hidden /> {t("profileSettings")}
                  </Link>
                  <button type="button" role="menuitem" onClick={logout} className="flex w-full items-center gap-2 px-4 py-3 text-start text-sm text-accent-live hover:bg-background">
                    <LogOut className="h-4 w-4" aria-hidden /> {t("logout")}
                  </button>
                </span>
              </>
            )}
          </span>
        </span>
      </div>
    </header>
  );
}
