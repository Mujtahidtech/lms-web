"use client";
import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Copy, KeyRound, Link2, MessageSquareText } from "lucide-react";
import { Button } from "@/src/shared/ui";

export type HandoverCredentials = { login: string; password: string; email?: string | null };

/** Copies text, falling back to a hidden textarea where the Clipboard API is unavailable (http, old browsers). */
async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const t = useTranslations("credentials");
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  useEffect(() => {
    if (state === "idle") return;
    const id = window.setTimeout(() => setState("idle"), 2000);
    return () => window.clearTimeout(id);
  }, [state]);
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      onClick={async () => setState((await copyText(text)) ? "done" : "failed")}
      aria-label={`${t("copy")} — ${label}`}
    >
      {state === "done" ? <Check className="h-4 w-4 text-accent-teal" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
      {state === "done" ? t("copied") : state === "failed" ? t("copyFailed") : t("copy")}
    </Button>
  );
}

/**
 * Hands newly issued login details to an admin/center so they can send them
 * to the person: login link (pre-filled mobile), mobile, one-time password
 * and a ready welcome message to paste into WhatsApp/SMS.
 *
 * The password is shown only here, once — the server stores it hashed.
 */
export function CredentialsHandover({
  name,
  credentials,
  placeName,
  kind,
}: {
  name: string;
  credentials: HandoverCredentials;
  /** Center / platform name shown in the welcome message. */
  placeName: string;
  kind: "student" | "owner";
}) {
  const t = useTranslations("credentials");
  // Rendered only after a user action (never during SSR), so window is available.
  const origin = typeof window === "undefined" ? "" : window.location.origin;

  const loginUrl = `${origin}/login?login=${encodeURIComponent(credentials.login)}`;
  const message = useMemo(
    () =>
      t(kind === "student" ? "welcomeStudent" : "welcomeOwner", {
        name,
        place: placeName,
        url: loginUrl,
        login: credentials.login,
        password: credentials.password,
      }),
    [t, kind, name, placeName, loginUrl, credentials.login, credentials.password]
  );

  const rows = [
    { icon: Link2, label: t("loginLink"), value: loginUrl, ltr: true },
    { icon: KeyRound, label: t("loginWith"), value: credentials.login, ltr: true },
    { icon: KeyRound, label: t("password"), value: credentials.password, ltr: true, mono: true },
  ];

  return (
    <div className="space-y-4">
      <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-200" role="note">
        {t("onceWarning")}
      </p>
      <dl className="space-y-2">
        {rows.map((row) => {
          const Icon = row.icon;
          return (
            <div key={row.label} className="flex items-center gap-2 rounded-lg border border-border px-3 py-2">
              <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              <div className="min-w-0 flex-1">
                <dt className="text-xs text-muted-foreground">{row.label}</dt>
                <dd dir={row.ltr ? "ltr" : undefined} className={`truncate text-sm font-semibold ${row.mono ? "font-mono tracking-wider" : ""}`}>
                  {row.value}
                </dd>
              </div>
              <CopyButton text={row.value} label={row.label} />
            </div>
          );
        })}
      </dl>
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <MessageSquareText className="h-4 w-4 text-muted-foreground" aria-hidden />
          <span className="text-sm font-semibold">{t("welcomeTitle")}</span>
          <span className="ms-auto"><CopyButton text={message} label={t("welcomeTitle")} /></span>
        </div>
        <textarea
          readOnly
          value={message}
          rows={8}
          aria-label={t("welcomeTitle")}
          className="w-full resize-none rounded-lg border border-border bg-background p-3 text-sm leading-relaxed"
        />
      </div>
    </div>
  );
}
