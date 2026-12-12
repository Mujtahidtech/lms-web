"use client";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Button, Card, CardContent, CardHeader, CardTitle, Input } from "@/src/shared/ui";
import type { ApiError } from "@/src/shared/api";
import { changePassword } from "../api/auth-api";

/** Lets any signed-in user replace a one-time password handed to them by a center or the platform. */
export function ChangePasswordCard() {
  const t = useTranslations("settings");
  const tc = useTranslations("common");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const mut = useMutation({
    mutationFn: () => changePassword({ current_password: current, password: next, password_confirmation: confirm }),
    onSuccess: () => {
      setCurrent(""); setNext(""); setConfirm(""); setError(null); setDone(true);
    },
    onError: (e) => {
      // http-client throws plain ApiError objects, not Error instances.
      const err = e as unknown as ApiError;
      const fieldErrors = err?.errors && !Array.isArray(err.errors) ? (err.errors as Record<string, string[]>) : {};
      setError(fieldErrors.current_password?.[0] ?? fieldErrors.password?.[0] ?? err?.message ?? tc("serverError"));
      setDone(false);
    },
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setDone(false);
    if (next.length < 8) return setError(t("passwordShort"));
    if (next !== confirm) return setError(t("passwordMismatch"));
    mut.mutate();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("passwordTitle")}</CardTitle>
        <p className="text-sm text-muted-foreground">{t("passwordHint")}</p>
      </CardHeader>
      <CardContent>
        <form className="grid gap-4 sm:max-w-md" onSubmit={submit} noValidate>
          <div>
            <label htmlFor="pw-current" className="mb-1.5 block text-sm font-semibold">{t("currentPassword")}</label>
            <Input id="pw-current" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
          </div>
          <div>
            <label htmlFor="pw-new" className="mb-1.5 block text-sm font-semibold">{t("newPassword")}</label>
            <Input id="pw-new" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required minLength={8} />
          </div>
          <div>
            <label htmlFor="pw-confirm" className="mb-1.5 block text-sm font-semibold">{t("confirmPassword")}</label>
            <Input id="pw-confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={8} />
          </div>
          {error && <p className="text-sm text-accent-live" role="alert">{error}</p>}
          {done && <p className="text-sm text-accent-teal" role="status">{t("passwordChanged")}</p>}
          <div>
            <Button type="submit" disabled={mut.isPending || !current || !next || !confirm}>
              {mut.isPending ? tc("loading") : t("passwordSave")}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
