import { getTranslations } from "next-intl/server";
import { Badge } from "@/src/shared/ui";

/** CSS/components mock of the SML dashboard + group chat (no generated images). */
export async function HeroMock() {
  const t = await getTranslations("landing.hero.mock");
  const tb = await getTranslations("brand");
  return (
    <div className="relative mx-auto w-full max-w-xl" aria-hidden>
      <div className="rounded-2xl border border-border bg-surface shadow-2xl shadow-primary/10">
        <div className="flex items-center gap-2 border-b border-border px-4 py-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-accent-live/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-accent-teal/80" />
          <span className="ms-2 text-xs font-semibold text-muted-foreground" dir="ltr">app.sml.education</span>
        </div>
        <div className="grid gap-4 p-4 sm:grid-cols-[1fr_1.1fr]">
          <div className="space-y-3">
            <div className="rounded-xl bg-primary/5 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold">{t("lesson")}</p>
                <Badge variant="live">● LIVE</Badge>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{t("today")} · 7:00 PM</p>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-border">
                <div className="h-full w-2/3 rounded-full bg-accent-teal" />
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{t("progress")} · 68%</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-border p-3">
                <p className="text-xl font-bold text-primary">128</p>
                <p className="text-xs text-muted-foreground">{t("students")}</p>
              </div>
              <div className="rounded-xl border border-border p-3">
                <p className="text-xl font-bold text-accent-teal">92%</p>
                <p className="text-xs text-muted-foreground">{t("exam")}</p>
              </div>
            </div>
            <div className="rounded-xl border border-border p-3">
              <p className="text-xs text-muted-foreground">{t("collect")}</p>
              <p className="text-lg font-bold" dir="ltr">EGP 24,600</p>
            </div>
          </div>
          <div className="flex flex-col rounded-xl border border-border">
            <p className="border-b border-border px-3 py-2 text-sm font-bold">{t("chat")} · {tb("name")}</p>
            <div className="flex-1 space-y-2 p-3 text-sm">
              <p className="max-w-[85%] rounded-2xl rounded-bs-sm bg-background px-3 py-2">{t("msg1")}</p>
              <p className="ms-auto max-w-[85%] rounded-2xl rounded-be-sm bg-primary px-3 py-2 text-primary-foreground">{t("msg2")}</p>
              <p className="max-w-[85%] rounded-2xl rounded-bs-sm bg-background px-3 py-2">{t("msg3")}</p>
            </div>
            <div className="border-t border-border px-3 py-2">
              <div className="flex items-center gap-2 rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground">
                <span className="flex-1">…</span>
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground">↑</span>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="absolute -bottom-4 -start-3 -z-0 hidden rounded-2xl bg-primary/10 px-4 py-3 sm:block">
        <p className="text-sm font-bold text-primary" dir="ltr">+38% {t("collect")}</p>
      </div>
    </div>
  );
}
