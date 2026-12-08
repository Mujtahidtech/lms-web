"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button, Modal } from "@/src/shared/ui";

// Placeholder contact links — replace with the real sales number before launch
// (documented in frontend-phase-1-report.md).
export const SALES_WHATSAPP_URL = "https://wa.me/200000000000";
export const SALES_CALL_URL = "tel:+200000000000";

export function TenantNotActiveModal() {
  const t = useTranslations("onboarding.modal");
  const tc = useTranslations("common");
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onEvent = () => setOpen(true);
    window.addEventListener("sml:tenant-not-active", onEvent);
    return () => window.removeEventListener("sml:tenant-not-active", onEvent);
  }, []);
  return (
    <Modal open={open} onClose={() => setOpen(false)} title={t("title")}>
      <p className="text-muted-foreground">{t("desc")}</p>
      <div className="mt-5 flex flex-wrap gap-2">
        <a href={SALES_WHATSAPP_URL} target="_blank" rel="noreferrer">
          <Button variant="live">{t("whatsapp")}</Button>
        </a>
        <a href={SALES_CALL_URL}>
          <Button variant="outline">{t("call")}</Button>
        </a>
        <Button variant="ghost" onClick={() => setOpen(false)}>{t("close")}</Button>
      </div>
      <span className="sr-only">{tc("cancel")}</span>
    </Modal>
  );
}
