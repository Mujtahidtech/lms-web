"use client";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { TicketCheck } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input } from "@/src/shared/ui";
import type { ApiError } from "@/src/shared/api";
import { redeemAccessCode } from "@/src/entities/course";

const KNOWN_CODES = ["ACCESS_CODE_INVALID", "ACCESS_CODE_DISABLED", "ACCESS_CODE_EXPIRED", "ACCESS_CODE_EXHAUSTED", "NOT_A_STUDENT"];

/** Student access-code redemption — POST /academics/access-codes/redeem with a
 *  distinct, human message per backend error code (invalid/disabled/expired/exhausted). */
export function RedeemCodeForm() {
  const t = useTranslations("courses");
  const tc = useTranslations("common");
  const qc = useQueryClient();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const mut = useMutation({
    mutationFn: () => redeemAccessCode(code.trim().toUpperCase()),
    onSuccess: (res) => {
      setError(null);
      setSuccess(t("redeem.success", { course: res.enrollment.course?.title ?? "" }));
      setCode("");
      qc.invalidateQueries({ queryKey: ["academics", "my-courses"] });
      qc.invalidateQueries({ queryKey: ["academics", "content"] });
    },
    onError: (e: ApiError) => {
      setSuccess(null);
      setError(KNOWN_CODES.includes(e?.code) ? t(`redeem.errors.${e.code}` as "redeem.errors.ACCESS_CODE_INVALID") : e?.message ?? tc("serverError"));
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TicketCheck className="h-5 w-5 text-primary" aria-hidden /> {t("redeem.title")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">{t("redeem.subtitle")}</p>
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => { e.preventDefault(); if (code.trim()) mut.mutate(); }}
        >
          <div className="min-w-56 flex-1">
            <label htmlFor="redeem-code" className="sr-only">{t("redeem.title")}</label>
            <Input
              id="redeem-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder={t("redeem.placeholder")}
              dir="ltr"
              className="text-center font-mono tracking-widest"
              autoComplete="off"
            />
          </div>
          <Button type="submit" disabled={!code.trim() || mut.isPending}>
            {mut.isPending ? tc("loading") : t("redeem.button")}
          </Button>
        </form>
        {error && <p className="text-sm text-accent-live" role="alert">{error}</p>}
        {success && <p className="text-sm font-semibold text-accent-teal" role="status">{success}</p>}
      </CardContent>
    </Card>
  );
}
