"use client";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Button, Skeleton } from "@/src/shared/ui";
import { useSessionStore } from "@/src/shared/lib/store";
import { useSessionHydrated } from "@/src/shared/lib/use-session-hydrated";
import { createTenant, fetchMe, toSessionUser } from "@/src/features/auth";
import { fetchMyTenants } from "@/src/entities/tenant";
import { PreviewBanner } from "@/src/widgets/preview-banner/ui/preview-banner";
import { TenantNotActiveModal } from "@/src/widgets/tenant-not-active-modal/ui/tenant-not-active-modal";
import { AppSidebar, type NavItem } from "@/src/widgets/sidebar";
import { AppHeader } from "@/src/widgets/header";
import { CallLayer } from "@/src/features/join-live";
import { MANAGER_ROLES, STAFF_ROLES, ShellContext, type ShellData } from "../model/shell-context";

export function AppShell({ children, locale }: { children: ReactNode; locale: string }) {
  const t = useTranslations("shell");
  const router = useRouter();
  const token = useSessionStore((s) => s.token);
  const tenantId = useSessionStore((s) => s.tenantId);
  const setTenantId = useSessionStore((s) => s.setTenantId);
  const setUser = useSessionStore((s) => s.setUser);
  const clear = useSessionStore((s) => s.clear);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const hydrated = useSessionHydrated();

  useEffect(() => {
    if (hydrated && !token) router.replace("/login");
  }, [hydrated, token, router]);

  // Retry a tenant creation interrupted during registration (phase 1 flow).
  useEffect(() => {
    if (!token) return;
    (async () => {
      try {
        const raw = sessionStorage.getItem("sml-pending-tenant");
        if (raw) {
          const created = await createTenant(JSON.parse(raw));
          setTenantId(created.tenant.id);
          sessionStorage.removeItem("sml-pending-tenant");
        }
      } catch {}
    })();
  }, [token, setTenantId]);

  const meQuery = useQuery({ queryKey: ["identity", "me"], queryFn: fetchMe, enabled: !!token, retry: false });
  const tenantsQuery = useQuery({ queryKey: ["tenancy", "my-tenants"], queryFn: fetchMyTenants, enabled: !!token, retry: false });
  // /identity/me carries the platform role: no more 403 probe of the admin
  // API on every page for regular users.
  const isPlatformStaff = !!meQuery.data?.user.platform_role;

  useEffect(() => {
    if (meQuery.data) setUser(toSessionUser(meQuery.data.user));
  }, [meQuery.data, setUser]);

  useEffect(() => {
    if (meQuery.error && (meQuery.error as { status?: number }).status === 401) {
      clear();
      router.replace("/login");
    }
  }, [meQuery.error, clear, router]);

  const memberships = useMemo(() => tenantsQuery.data?.memberships ?? [], [tenantsQuery.data]);

  // Platform staff with no center/teacher membership have nothing to do in
  // the tenant app: their whole flow lives in /admin.
  const adminOnly = isPlatformStaff && tenantsQuery.isSuccess && memberships.length === 0;
  useEffect(() => {
    if (adminOnly) router.replace("/admin");
  }, [adminOnly, router]);

  // Default the current tenant to the stored one, else the first membership.
  useEffect(() => {
    if (memberships.length === 0) return;
    if (!tenantId || !memberships.some((m) => m.id === tenantId)) setTenantId(memberships[0].id);
  }, [memberships, tenantId, setTenantId]);

  const current = useMemo(
    () => memberships.find((m) => m.id === tenantId) ?? memberships[0] ?? null,
    [memberships, tenantId]
  );
  const role = current?.role ?? null;
  const isManager = !!role && MANAGER_ROLES.includes(role);
  const isStaff = !!role && STAFF_ROLES.includes(role);
  const isStudent = role === "student";
  const hasMemberships = memberships.length > 0;

  const navItems: NavItem[] = useMemo(() => {
    const items: NavItem[] = [{ href: "/app", key: "home", icon: "home" }];
    if (hasMemberships) {
      items.push(
        { href: "/app/courses", key: "courses", icon: "courses" },
        { href: "/app/exams", key: "exams", icon: "exams" }
      );
      if (isManager) items.push({ href: "/app/students", key: "students", icon: "students" });
      if (isStaff) items.push({ href: "/app/groups", key: "groups", icon: "groups" });
      if (isManager) items.push({ href: "/app/members", key: "members", icon: "members" });
      items.push(
        { href: "/app/chat", key: "chat", icon: "chat" },
        { href: "/app/live", key: "live", icon: "live" }
      );
    }
    items.push(
      { href: "/app/billing", key: "billing", icon: "billing" },
      // Guardian links are identity-level (not tenant memberships), so the
      // guardian portal is reachable for every signed-in user.
      { href: "/app/guardian", key: "guardian", icon: "guardian" },
      { href: "/app/settings", key: "settings", icon: "settings" }
    );
    if (isPlatformStaff) items.push({ href: "/admin", key: "admin", icon: "admin" });
    return items;
  }, [hasMemberships, isManager, isStaff, isPlatformStaff]);

  if (!token) return null;

  // Tenant-scoped pages send X-Tenant-Id: never render them before the
  // current tenant is known (otherwise their first requests fail with 400).
  const tenantPending = memberships.length > 0 && (!tenantId || !memberships.some((m) => m.id === tenantId));

  if (meQuery.isLoading || tenantsQuery.isLoading || tenantPending || adminOnly) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-4 px-4 py-8" aria-label={t("loading")}>
        <Skeleton className="h-10 w-64" /><Skeleton className="h-40 w-full" /><Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (meQuery.isError || !meQuery.data) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col items-center justify-center px-4 text-center">
        <h1 className="text-xl font-bold">{t("loadErrorTitle")}</h1>
        <p className="mt-2 text-muted-foreground">{t("loadError")}</p>
        <Button className="mt-5" onClick={() => { meQuery.refetch(); tenantsQuery.refetch(); }}>{t("retry")}</Button>
      </main>
    );
  }

  const shell: ShellData = {
    user: meQuery.data.user,
    memberships,
    current,
    role,
    isManager,
    isStaff,
    isStudent,
  };

  return (
    <ShellContext.Provider value={shell}>
      <div className="flex min-h-screen">
        <AppSidebar items={navItems} open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <div className="flex min-w-0 flex-1 flex-col">
          {current?.status === "pending_verification" && <PreviewBanner />}
          <AppHeader locale={locale} memberships={memberships} current={current} onMenu={() => setSidebarOpen(true)} />
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
        </div>
        <TenantNotActiveModal />
        {current?.status === "active" && <CallLayer userId={meQuery.data.user.id} tenantId={tenantId} />}
      </div>
    </ShellContext.Provider>
  );
}
