"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  BookOpen, ClipboardList, CreditCard, HeartHandshake, Home, Layers, MessageCircle, Settings, ShieldCheck, Users, UserSquare2, Video, X,
} from "lucide-react";
import { cn } from "@/src/shared/lib/utils";

export type NavItem = { href: string; key: string; icon: "home" | "courses" | "exams" | "students" | "members" | "groups" | "chat" | "live" | "billing" | "guardian" | "admin" | "settings" };

const ICONS = {
  home: Home, courses: BookOpen, exams: ClipboardList, students: UserSquare2, members: Users,
  groups: Layers, chat: MessageCircle, live: Video, billing: CreditCard, guardian: HeartHandshake,
  admin: ShieldCheck, settings: Settings,
} as const;

export function AppSidebar({ items, open, onClose }: { items: NavItem[]; open: boolean; onClose: () => void }) {
  const t = useTranslations("shell.nav");
  const pathname = usePathname() ?? "";
  return (
    <>
      {open && <button aria-hidden tabIndex={-1} className="fixed inset-0 z-30 bg-black/50 lg:hidden" onClick={onClose} />}
      <aside
        className={cn(
          "fixed inset-y-0 start-0 z-40 flex w-64 shrink-0 flex-col border-e border-border bg-surface transition-transform lg:sticky lg:top-0 lg:h-screen",
          open ? "translate-x-0" : "-translate-x-full rtl:translate-x-full lg:translate-x-0 lg:rtl:translate-x-0"
        )}
        aria-label={t("label")}
      >
        <div className="flex items-center gap-2 border-b border-border px-4 py-4">
          <Link href="/app" className="flex items-center gap-2" onClick={onClose}>
            <Image src="/brand/logo-mark.svg" alt="SML" width={36} height={36} />
            <span className="leading-tight">
              <span className="block font-bold">SML · سمل</span>
              <span className="block text-[11px] text-muted-foreground">{t("tagline")}</span>
            </span>
          </Link>
          <button type="button" className="ms-auto rounded-lg p-2 hover:bg-background lg:hidden" onClick={onClose} aria-label={t("close")}>
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto p-3">
          <ul className="space-y-1">
            {items.map((item) => {
              const Icon = ICONS[item.icon];
              const active = item.href === "/app" ? pathname === "/app" : pathname.startsWith(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onClose}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-semibold transition-colors",
                      active ? "bg-primary text-primary-foreground" : "hover:bg-background"
                    )}
                  >
                    <Icon className="h-5 w-5 shrink-0" aria-hidden />
                    {t(item.key)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>
    </>
  );
}
