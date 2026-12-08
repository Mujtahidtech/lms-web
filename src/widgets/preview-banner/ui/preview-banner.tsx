"use client";
import { useTranslations } from "next-intl";
import { Button } from "@/src/shared/ui";
import { SALES_CALL_URL, SALES_WHATSAPP_URL } from "@/src/widgets/tenant-not-active-modal/ui/tenant-not-active-modal";

/** Fixed Preview-Mode banner (SRS 3.2) — shown while the tenant is pending activation. */
export function PreviewBanner() {
  const t = useTranslations("onboarding.banner");
  return (
    <div className="sticky top-0 z-40 border-b border-amber-300/60 bg-amber-100 text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-100">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 sm:px-6">
        <p className="text-sm">
          <strong className="font-bold">{t("title")} — </strong>
          {t("desc")}
        </p>
        <span className="ms-auto flex gap-2">
          <a href={SALES_WHATSAPP_URL} target="_blank" rel="noreferrer"><Button size="sm" variant="live">{t("whatsapp")}</Button></a>
          <a href={SALES_CALL_URL}><Button size="sm" variant="outline">{t("call")}</Button></a>
        </span>
      </div>
    </div>
  );
}
