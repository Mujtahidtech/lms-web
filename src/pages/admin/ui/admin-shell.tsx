"use client";
import { useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ArrowRight, Building, ClipboardCheck, LayoutDashboard, LogOut, Megaphone, ShieldCheck, Wallet, X } from "lucide-react";
import { Button, Card, CardContent, Skeleton } from "@/src/shared/ui";
import { useSessionStore } from "@/src/shared/lib/store";
import { useSessionHydrated } from "@/src/shared/lib/use-session-hydrated";
import { fetchPlatformDashboard } from "@/src/entities/platform";
import { fetchMe, logoutUser, toSessionUser } from "@/src/features/auth";
import { LocaleToggle, ThemeToggle } from "@/src/widgets/header";
import { cn } from "@/src/shared/lib/utils";

const NAV = [
  { href: "/admin", key: "dashboard", icon: LayoutDashboard },
  { href: "/admin/verifications", key: "verifications", icon: ClipboardCheck },
  { href: "/admin/tenants", key: "tenants", icon: Building },
  { href: "/admin/plans", key: "plans", icon: Wallet },
  { href: "/admin/leads", key: "leads", icon: Megaphone },
] as const;

/**
 * Platform admin shell — a SEPARATE section from the tenant app shell, with
 * its own navigation, header and sign-out. Platform staff land here straight
 * after login; the tenant app is only offered when the account also belongs
 * to a center.
 *
 * Who is platform staff? GET /identity/me returns `platform_role`
 * (platform_admin = writes, platform_support = read-only). Every endpoint
 * re-checks on the server regardless; this gate is UX, not security.
 */
export function AdminShell({ children, locale }: { children: ReactNode; locale: string }) {
  const t = useTranslations("admin");
  const tc = useTranslations("common");
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const token = useSessionStore((s) => s.token);
  const setUser = useSessionStore((s) => s.setUser);
  const clear = useSessionStore((s) => s.clear);
  const [open, setOpen] = useState(false);
  const hydrated = useSessionHydrated();

  useEffect(() => {
    if (hydrated && !token) router.replace("/login");
  }, [hydrated, token, router]);

  const me = useQuery({ queryKey: ["identity", "me"], queryFn: fetchMe, enabled: !!token, retry: false });
  const platformRole = me.data?.user.platform_role ?? null;
  // Pending-verification counter for the nav badge (staff only).
  const dashboard = useQuery({
    queryKey: ["platform", "dashboard"],
    queryFn: fetchPlatformDashboard,
    enabled: !!platformRole,
    retry: false,
  });

  useEffect(() => {
    if (me.data) setUser(toSessionUser(me.data.user));
  }, [me.data, setUser]);

  useEffect(() => {
    if (me.error && (me.error as { status?: number }).status === 401) {
      clear();
      router.replace("/login");
    }
  }, [me.error, clear, router]);

  const logout = async () => {
    try { await logoutUser(); } catch {}
    clear();
    router.replace("/login");
  };

  if (!token) return null;

  if (me.isLoading) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-4 px-4 py-8" aria-label={tc("loading")}>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (me.isError || !me.data || !platformRole) {
    const forbidden = !!me.data && !platformRole;
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col items-center justify-center px-4 text-center">
        <ShieldCheck className="h-12 w-12 text-muted-foreground" aria-hidden />
        <h1 className="mt-4 text-xl font-bold">{forbidden ? t("unauthorizedTitle") : t("loadErrorTitle")}</h1>
        <p className="mt-2 text-muted-foreground">{forbidden ? t("unauthorizedHint") : tc("connectionError")}</p>
        <div className="mt-5 flex gap-2">
          <Link href="/app"><Button>{t("backToApp")}</Button></Link>
          {!forbidden && (
            <Button variant="outline" onClick={() => me.refetch()}>{tc("tryAgain")}</Button>
          )}
        </div>
      </main>
    );
  }

  const pending = dashboard.data?.dashboard.tenants.pending_verification ?? 0;
  const hasTenantApp = (me.data.memberships ?? []).length > 0;
  const user = me.data.user;

  return (
    <div className="flex min-h-screen">
      {open && <button aria-hidden tabIndex={-1} className="fixed inset-0 z-30 bg-black/50 lg:hidden" onClick={() => setOpen(false)} />}
      <aside
        className={cn(
          "fixed inset-y-0 start-0 z-40 flex w-64 shrink-0 flex-col border-e border-border bg-surface transition-transform lg:sticky lg:top-0 lg:h-screen",
          open ? "translate-x-0" : "-translate-x-full rtl:translate-x-full lg:translate-x-0 lg:rtl:translate-x-0"
        )}
        aria-label={t("navLabel")}
      >
        <div className="flex items-center gap-2 border-b border-border px-4 py-4">
          <Link href="/admin" className="flex items-center gap-2" onClick={() => setOpen(false)}>
            <Image src="/brand/logo-mark.svg" alt="SML" width={36} height={36} />
            <span className="leading-tight">
              <span className="block font-bold">SML · سمل</span>
              <span className="block text-[11px] text-muted-foreground">{t("sectionTagline")}</span>
            </span>
          </Link>
          <button type="button" className="ms-auto rounded-lg p-2 hover:bg-background lg:hidden" onClick={() => setOpen(false)} aria-label={t("closeMenu")}>
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto p-3">
          <ul className="space-y-1">
            {NAV.map((item) => {
              const Icon = item.icon;
              const active = item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-semibold transition-colors",
                      active ? "bg-primary text-primary-foreground" : "hover:bg-background"
                    )}
                  >
                    <Icon className="h-5 w-5 shrink-0" aria-hidden />
                    {t(`nav.${item.key}` as "nav.dashboard")}
                    {item.key === "verifications" && pending > 0 && (
                      <span className="ms-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-accent-live px-1 text-[11px] font-bold text-white">
                        {pending > 99 ? "99+" : pending}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="space-y-1 border-t border-border p-3">
          <div className="px-3 py-2">
            <p className="truncate text-sm font-semibold">{user.name}</p>
            <p className="text-xs text-muted-foreground">{t(`roleName.${platformRole}` as "roleName.platform_admin")}</p>
          </div>
          {hasTenantApp && (
            <Link href="/app" className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-semibold hover:bg-background">
              <ArrowRight className="h-5 w-5 shrink-0 rtl:rotate-180" aria-hidden /> {t("openTenantApp")}
            </Link>
          )}
          <button type="button" onClick={logout} className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-semibold text-accent-live hover:bg-background">
            <LogOut className="h-5 w-5 shrink-0" aria-hidden /> {t("logout")}
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b border-border bg-surface/95 backdrop-blur">
          <div className="flex items-center gap-2 px-4 py-3 sm:px-6">
            <button type="button" className="rounded-lg p-2 hover:bg-background lg:hidden" onClick={() => setOpen(true)} aria-label={t("openMenu")}>
              <LayoutDashboard className="h-5 w-5" aria-hidden />
            </button>
            <span className="font-bold">{t("title")}</span>
            <span className="ms-auto flex items-center gap-2">
              <LocaleToggle locale={locale} />
              <ThemeToggle />
            </span>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      </div>
    </div>
  );
}

/** Shared "section still loading / failed" card for admin pages. */
export function AdminSectionState({ loading, error, onRetry }: { loading?: boolean; error?: boolean; onRetry?: () => void }) {
  const tc = useTranslations("common");
  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }
  if (error) {
    return (
      <Card>
        <CardContent className="space-y-3 py-8 text-center">
          <p className="text-muted-foreground">{tc("connectionError")}</p>
          {onRetry && <Button variant="outline" onClick={onRetry}>{tc("tryAgain")}</Button>}
        </CardContent>
      </Card>
    );
  }
  return null;
}
