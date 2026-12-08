"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/src/shared/ui";

export function ThemeToggle() {
  const t = useTranslations("common");
  const [dark, setDark] = useState(false);
  useEffect(() => { setDark(document.documentElement.classList.contains("dark")); }, []);
  const toggle = () => {
    const next = !dark; setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try { localStorage.setItem("sml-theme", next ? "dark" : "light"); } catch {}
  };
  return <Button variant="outline" size="sm" onClick={toggle} aria-label={dark ? t("lightMode") : t("darkMode")}>{dark ? "☀️ " + t("lightMode") : "🌙 " + t("darkMode")}</Button>;
}

export function LocaleToggle({ locale }: { locale: string }) {
  const t = useTranslations("common");
  const router = useRouter();
  const toggle = () => {
    const next = locale === "ar" ? "en" : "ar";
    document.cookie = `sml-locale=${next}; path=/; max-age=31536000`;
    router.refresh();
  };
  return <Button variant="ghost" size="sm" onClick={toggle} aria-label="Switch language">{t("language")}</Button>;
}
