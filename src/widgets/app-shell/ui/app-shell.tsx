"use client";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Button, Skeleton } from "@/src/shared/ui";
import { useSessionStore } from "@/src/shared/lib/store";
import { createTenant, fetchMe } from "@/src/features/auth";
import { fetchMyTenants } from "@/src/entities/tenant";
import { fetchPlatformDashboard } from "@/src/entities/platform";
import { PreviewBanner } from "@/src/widgets/preview-banner/ui/preview-banner";
import { TenantNotActiveModal } from "@/src/widgets/tenant-not-active-modal/ui/tenant-not-active-modal";
import { AppSidebar, type NavItem } from "@/src/widgets/sidebar";
import { AppHeader } from "@/src/widgets/header";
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

  useEffect(() => {
    if (!token) router.replace("/login");
  }, [token, router]);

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
  // Platform staff probe (phase 7): /identity/me does not expose the spatie
  // platform roles, so the nav shows the admin entry only when the staff-read
  // dashboard endpoint actually answers. One cached request; silent 403 for
  // everyone else.
  const platformProbe = useQuery({
    queryKey: ["platform", "dashboard"],
    queryFn: fetchPlatformDashboard,
    enabled: !!token,
    retry: false,
    staleTime: 5 * 60_000,
  });
  const isPlatformStaff = !!platformProbe.data;

  useEffect(() => {
    if (meQuery.data) {
      const u = meQuery.data.user;
      setUser({ id: u.id, name: u.name, mobile: u.mobile, email: u.email });
    }
  }, [meQuery.data, setUser]);

  useEffect(() => {
    if (meQuery.error && (meQuery.error as { status?: number }).status === 401) {
      clear();
      router.replace("/login");
    }
  }, [meQuery.error, clear, router]);

  const memberships = tenantsQuery.data?.memberships ?? [];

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

  if (meQuery.isLoading || tenantsQuery.isLoading) {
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
      </div>
    </ShellContext.Provider>
  );
}
