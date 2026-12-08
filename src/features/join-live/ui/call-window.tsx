"use client";
import { useTranslations } from "next-intl";
import { PhoneIncoming, PhoneOff } from "lucide-react";
import { Button } from "@/src/shared/ui";
import { acceptCall, endCall, rejectCall } from "@/src/entities/live-session";
import { useCallStore } from "../model/call-store";
import { LiveStage } from "@/src/widgets/live-stage";

/**
 * Call overlays (phase 6).
 * - ActiveCallWindow: the caller lands here straight from POST /live/calls
 *   (token included in the response). Ending the window calls POST end.
 * - IncomingCallPrompt: fully wired to accept/reject — it renders whenever a
 *   ringing call is placed in the store. Backend gap: today the API offers
 *   no incoming-call discovery (no list endpoint, no broadcast event), so
 *   nothing can populate it yet; see the phase report.
 */
export function ActiveCallWindow() {
  const t = useTranslations("live");
  const active = useCallStore((s) => s.active);
  const clear = useCallStore((s) => s.clear);
  if (!active) return null;

  const leave = async () => {
    try {
      await endCall(active.call.id);
    } catch {
      /* call may already be over */
    }
    clear();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-3" role="dialog" aria-modal="true" aria-label={t("call.title")}>
      <div className="w-full max-w-4xl">
        <LiveStage
          token={active.token}
          serverUrl={active.url}
          title={`${t("call.with")} ${active.peerName}`}
          audioOnly={active.call.type === "audio"}
          onLeave={() => void leave()}
        />
        <div className="mt-3 flex items-center justify-center gap-3">
          <span className="text-sm text-white/80">
            {active.call.status === "ringing" ? t("call.ringing") : t("call.ongoing")}
          </span>
          <Button variant="live" onClick={() => void leave()}>
            <PhoneOff className="me-2 h-4 w-4" /> {t("call.end")}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function IncomingCallPrompt() {
  const t = useTranslations("live");
  const incoming = useCallStore((s) => s.incoming);
  const setIncoming = useCallStore((s) => s.setIncoming);
  const setActive = useCallStore((s) => s.setActive);
  if (!incoming) return null;

  const accept = async () => {
    try {
      const res = await acceptCall(incoming.call.id);
      setActive({ call: res.call, token: res.token, url: res.url, room: res.room, peerName: incoming.peerName });
    } finally {
      setIncoming(null);
    }
  };
  const reject = async () => {
    try {
      await rejectCall(incoming.call.id);
    } finally {
      setIncoming(null);
    }
  };

  return (
    <div className="fixed bottom-4 end-4 z-[60] w-80 rounded-2xl border border-border bg-surface p-4 shadow-2xl" role="alertdialog" aria-label={t("call.incoming")}>
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--accent-live)] text-white">
          <PhoneIncoming className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="truncate font-semibold">{incoming.peerName}</p>
          <p className="text-xs text-muted-foreground">
            {incoming.call.type === "audio" ? t("call.audioCall") : t("call.videoCall")}
          </p>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <Button className="flex-1" onClick={() => void accept()}>{t("call.accept")}</Button>
        <Button variant="outline" className="flex-1" onClick={() => void reject()}>{t("call.reject")}</Button>
      </div>
    </div>
  );
}
