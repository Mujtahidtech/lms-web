"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button, Card, CardContent, Skeleton } from "@/src/shared/ui";
import { useSessionStore } from "@/src/shared/lib/store";
import { acceptInvitation } from "@/src/entities/tenant";

export function InviteAcceptPage({ token }: { token: string | null }) {
  const t = useTranslations("invite");
  const authToken = useSessionStore((s) => s.token);
  const setTenantId = useSessionStore((s) => s.setTenantId);
  const [state, setState] = useState<"idle" | "working" | "done" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const ran = useRef(false);

  useEffect(() => {
    if (!token || !authToken || ran.current) return;
    ran.current = true;
    setState("working");
    acceptInvitation(token)
      .then((res) => { setTenantId(res.member.tenant_id); setState("done"); })
      .catch((e: { message?: string }) => { setErrorMsg(e?.message ?? null); setState("error"); });
  }, [token, authToken, setTenantId]);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col items-center justify-center px-4 py-10">
      <Card className="w-full">
        <CardContent className="space-y-4 py-8 text-center">
          <h1 className="text-2xl font-bold">{t("title")}</h1>
          {!token ? (
            <p className="text-muted-foreground">{t("missingToken")}</p>
          ) : !authToken ? (
            <>
              <p className="text-muted-foreground">{t("needLogin")}</p>
              <Link href="/login"><Button>{t("goLogin")}</Button></Link>
            </>
          ) : state === "working" || state === "idle" ? (
            <div className="space-y-2"><Skeleton className="h-6 w-full" /><p className="text-sm text-muted-foreground">{t("working")}</p></div>
          ) : state === "done" ? (
            <>
              <p className="text-accent-teal">{t("done")}</p>
              <Link href="/app"><Button>{t("goApp")}</Button></Link>
            </>
          ) : (
            <p className="text-accent-live" role="alert">{errorMsg ?? t("error")}</p>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
