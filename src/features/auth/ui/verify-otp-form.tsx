"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button, Card, CardContent, CardHeader, CardTitle } from "@/src/shared/ui";
import { useSessionStore } from "@/src/shared/lib/store";
import { createTenant, verifyOtp } from "../api/auth-api";
import { OtpInput } from "./otp-input";
import { isApiError } from "./form-utils";

/**
 * OTP verification step — used after registration and when login reports
 * MOBILE_NOT_VERIFIED. On success it stores the token, then creates the
 * pending tenant (center/solo) if the registration flow left one behind.
 */
export function VerifyOtpForm({ mobile, debugOtp }: { mobile: string; debugOtp?: string | null }) {
  const t = useTranslations("auth");
  const tc = useTranslations("common");
  const router = useRouter();
  const setToken = useSessionStore((s) => s.setToken);
  const setTenantId = useSessionStore((s) => s.setTenantId);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState<string | null>(debugOtp ?? null);

  useEffect(() => {
    if (hint) return;
    try { const v = sessionStorage.getItem("sml-debug-otp"); if (v) setHint(v); } catch {}
  }, [hint]);

  const submit = async () => {
    setError(null);
    if (!/^\d{6}$/.test(code)) { setError(t("validation.code")); return; }
    setBusy(true);
    try {
      const res = await verifyOtp({ mobile, code });
      if (res.token) setToken(res.token);
      // Create the pending tenant chosen in the registration form, if any.
      try {
        const raw = sessionStorage.getItem("sml-pending-tenant");
        if (raw) {
          const pending = JSON.parse(raw) as { type: "center" | "solo"; name: string; address?: string };
          const created = await createTenant(pending);
          setTenantId(created.tenant.id);
          sessionStorage.removeItem("sml-pending-tenant");
        }
        sessionStorage.removeItem("sml-debug-otp");
      } catch { /* tenant creation is retried on /app — never block entry */ }
      router.push("/app");
    } catch (e) {
      if (isApiError(e)) setError(e.status >= 500 ? tc("serverError") : t("otp.wrong"));
      else setError(tc("connectionError"));
    } finally { setBusy(false); }
  };

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle className="text-2xl">{t("otp.title")}</CardTitle>
        <p className="text-sm text-muted-foreground">{t("otp.subtitle")}</p>
        <p className="text-sm font-semibold" dir="ltr">{mobile}</p>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <OtpInput value={code} onChange={(v) => { setCode(v); setError(null); }} invalid={!!error} />
          {hint && (
            <p className="rounded-lg bg-teal-50 px-3 py-2 text-center text-sm text-teal-800 dark:bg-teal-500/10 dark:text-teal-200">
              {t("otp.devHint")} <strong dir="ltr">{hint}</strong>
            </p>
          )}
          {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-center text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{error}</p>}
          <Button className="w-full" size="lg" onClick={submit} disabled={busy || code.length !== 6}>
            {busy ? t("otp.verifying") : t("otp.submit")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
