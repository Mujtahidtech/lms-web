"use client";
import Image from "next/image";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button } from "@/src/shared/ui";
import { LocaleToggle, ThemeToggle } from "@/src/widgets/header";

const NAV = [
  { href: "#audience", key: "audience" },
  { href: "#joker", key: "joker" },
  { href: "#features", key: "features" },
  { href: "#guardian", key: "guardian" },
  { href: "#pricing", key: "pricing" },
  { href: "#faq", key: "faq" },
] as const;

export function MarketingHeader({ locale }: { locale: string }) {
  const t = useTranslations("landing.nav");
  const tc = useTranslations("common");
  const tb = useTranslations("brand");
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur">
      <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5" aria-label={tb("latin")}>
          <Image src="/brand/logo-mark.svg" alt="SML" width={40} height={40} priority />
          <span className="leading-tight">
            <span className="block text-lg font-bold">{tb("name")} <span className="text-muted-foreground">· {tb("latin")}</span></span>
            <span className="block text-xs text-muted-foreground">{tb("tagline")}</span>
          </span>
        </Link>
        <nav className="mx-4 hidden flex-1 items-center justify-center gap-5 text-sm font-medium lg:flex" aria-label="Landing">
          {NAV.map((n) => (
            <a key={n.key} href={n.href} className="text-muted-foreground transition-colors hover:text-foreground">{t(n.key)}</a>
          ))}
        </nav>
        <span className="ms-auto flex items-center gap-2 lg:ms-0">
          <LocaleToggle locale={locale} />
          <ThemeToggle />
          <Link href="/login"><Button variant="ghost" size="sm">{tc("login")}</Button></Link>
          <Link href="/register"><Button size="sm">{tc("start")}</Button></Link>
        </span>
      </div>
    </header>
  );
}
