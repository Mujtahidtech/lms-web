"use client";
import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label } from "@/src/shared/ui";
import { forgotPassword, resetPassword } from "../api/auth-api";
import { OtpInput } from "./otp-input";
import { isApiError } from "./form-utils";

export function ForgotPasswordForm() {
  const t = useTranslations("auth");
  const tc = useTranslations("common");
  const [step, setStep] = useState<"mobile" | "reset" | "done">("mobile");
  const [mobile, setMobile] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [hint, setHint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const sendCode = async () => {
    setError(null);
    if (!mobile.trim()) { setError(t("validation.required")); return; }
    setBusy(true);
    try {
      const res = await forgotPassword({ mobile });
      if (res.debug_otp) setHint(res.debug_otp);
      setStep("reset");
    } catch (e) {
      setError(isApiError(e) ? (e.status >= 500 ? tc("serverError") : e.message) : tc("connectionError"));
    } finally { setBusy(false); }
  };

  const doReset = async () => {
    setError(null);
    if (!/^\d{6}$/.test(code)) { setError(t("validation.code")); return; }
    if (password.length < 8) { setError(t("validation.passwordMin")); return; }
    setBusy(true);
    try {
      await resetPassword({ mobile, code, password });
      setStep("done");
    } catch (e) {
      setError(isApiError(e) ? (e.status >= 500 ? tc("serverError") : t("otp.wrong")) : tc("connectionError"));
    } finally { setBusy(false); }
  };

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle className="text-2xl">{step === "reset" ? t("forgot.resetTitle") : t("forgot.title")}</CardTitle>
        <p className="text-sm text-muted-foreground">{step === "reset" ? t("forgot.resetSubtitle") : t("forgot.subtitle")}</p>
      </CardHeader>
      <CardContent>
        {step === "done" ? (
          <div className="space-y-4 text-center">
            <p className="rounded-lg bg-teal-50 px-3 py-3 text-teal-800 dark:bg-teal-500/10 dark:text-teal-200">{t("forgot.done")}</p>
            <Link href="/login"><Button className="w-full" size="lg">{tc("login")}</Button></Link>
          </div>
        ) : step === "mobile" ? (
          <div className="space-y-4">
            <div>
              <Label htmlFor="fp-mobile">{t("fields.mobile")}</Label>
              <Input id="fp-mobile" inputMode="tel" dir="ltr" className="text-start" value={mobile} onChange={(e) => setMobile(e.target.value)} />
            </div>
            {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{error}</p>}
            <Button className="w-full" size="lg" onClick={sendCode} disabled={busy}>{busy ? tc("loading") : t("forgot.sendCode")}</Button>
            <p className="text-center text-sm"><Link href="/login" className="font-medium text-primary hover:underline">{t("forgot.backLogin")}</Link></p>
          </div>
        ) : (
          <div className="space-y-4">
            <OtpInput value={code} onChange={(v) => { setCode(v); setError(null); }} invalid={!!error} />
            {hint && <p className="rounded-lg bg-teal-50 px-3 py-2 text-center text-sm text-teal-800 dark:bg-teal-500/10 dark:text-teal-200">{t("otp.devHint")} <strong dir="ltr">{hint}</strong></p>}
            <div>
              <Label htmlFor="fp-password">{t("forgot.newPassword")}</Label>
              <Input id="fp-password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-center text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{error}</p>}
            <Button className="w-full" size="lg" onClick={doReset} disabled={busy}>{busy ? tc("loading") : t("forgot.resetSubmit")}</Button>
            <p className="text-center text-sm"><Link href="/login" className="font-medium text-primary hover:underline">{t("forgot.backLogin")}</Link></p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
