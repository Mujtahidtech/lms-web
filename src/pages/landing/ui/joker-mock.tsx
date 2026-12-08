import { getTranslations } from "next-intl/server";
import { Hand, MicOff, Video } from "lucide-react";
import { Badge } from "@/src/shared/ui";

/** CSS/components mock of the live room + chat for the "joker" section. */
export async function JokerMock() {
  const t = await getTranslations("landing");
  return (
    <div className="grid gap-4 lg:grid-cols-2" aria-hidden>
      <div className="overflow-hidden rounded-2xl border border-border bg-[#17142b] text-white shadow-xl">
        <div className="flex items-center justify-between px-4 py-3">
          <p className="font-bold">{t("joker.liveTitle")}</p>
          <Badge variant="live">● LIVE</Badge>
        </div>
        <div className="relative mx-4 flex h-44 items-center justify-center rounded-xl bg-gradient-to-br from-primary-deep via-primary to-[#6d5df6]">
          <span className="flex h-20 w-20 items-center justify-center rounded-full bg-white/15 text-3xl font-bold">ك</span>
          <span className="absolute bottom-3 start-3 rounded-md bg-black/45 px-2 py-0.5 text-xs">{t("joker.liveTeacher")}</span>
          <span className="absolute bottom-3 end-3 flex items-center gap-1 rounded-md bg-black/45 px-2 py-0.5 text-xs"><Video className="h-3.5 w-3.5" /> HD</span>
        </div>
        <div className="flex items-center justify-center gap-3 px-4 py-4">
          <span className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs"><MicOff className="h-4 w-4 text-accent-live" />{t("joker.muted")}</span>
          <span className="rounded-full bg-accent-live px-4 py-1.5 text-xs font-bold">{t("joker.join")}</span>
          <span className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs"><Hand className="h-4 w-4" />{t("joker.raise")}</span>
        </div>
      </div>
      <div className="flex flex-col rounded-2xl border border-border bg-surface shadow-xl">
        <p className="border-b border-border px-4 py-3 font-bold">{t("joker.chatName")}</p>
        <div className="flex-1 space-y-2.5 p-4 text-sm">
          <p className="max-w-[80%] rounded-2xl rounded-bs-sm bg-background px-3 py-2">{t("hero.mock.msg1")}</p>
          <p className="ms-auto max-w-[80%] rounded-2xl rounded-be-sm bg-primary px-3 py-2 text-primary-foreground">{t("hero.mock.msg2")}</p>
          <p className="max-w-[80%] rounded-2xl rounded-bs-sm bg-background px-3 py-2">{t("hero.mock.msg3")}</p>
          <p className="text-center text-xs text-muted-foreground">✓✓ · 7:02 PM</p>
        </div>
        <div className="grid grid-cols-3 gap-2 border-t border-border p-3 text-center text-xs text-muted-foreground">
          <span>128 {t("hero.mock.students")}</span>
          <span>{t("hero.mock.exam")}</span>
          <span className="font-semibold text-accent-teal">{t("hero.mock.progress")} 68%</span>
        </div>
      </div>
    </div>
  );
}
