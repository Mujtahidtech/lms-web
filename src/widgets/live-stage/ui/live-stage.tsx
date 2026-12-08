"use client";
import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  LiveKitRoom,
  RoomAudioRenderer,
  GridLayout,
  ParticipantTile,
  ControlBar,
  useTracks,
  useConnectionState,
  useParticipants,
  useLocalParticipant,
} from "@livekit/components-react";
import { ConnectionState, Track, type Participant } from "livekit-client";
import "@livekit/components-styles";
import { AlertTriangle, Hand, Loader2, VideoOff } from "lucide-react";
import { Button } from "@/src/shared/ui";

/**
 * Branded LiveKit stage (phase 6). Wraps @livekit/components-react primitives
 * (not the stock VideoConference chrome) in SML identity: a slim header with
 * the live dot in Live Coral, the participant grid, and the standard control
 * bar plus a raise-hand toggle (participant attribute `sml_hand_raised`).
 * Connection problems are surfaced honestly — no fake "connected" state.
 */

function StageGrid() {
  const tracks = useTracks(
    [
      { source: Track.Source.Camera, withPlaceholder: true },
      { source: Track.Source.ScreenShare, withPlaceholder: false },
    ],
    { onlySubscribed: false }
  );
  return (
    <GridLayout tracks={tracks} style={{ height: "100%" }}>
      <ParticipantTile />
    </GridLayout>
  );
}

function StageStatus({ audioOnly }: { audioOnly?: boolean }) {
  const t = useTranslations("live");
  const state = useConnectionState();
  const participants = useParticipants();
  const raised = participants.filter((p: Participant) => p.attributes?.sml_hand_raised === "1").length;

  return (
    <div className="flex items-center gap-3 text-xs text-white/80">
      {state === ConnectionState.Connecting && (
        <span className="inline-flex items-center gap-1.5">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> {t("room.connecting")}
        </span>
      )}
      {state === ConnectionState.Connected && (
        <span className="inline-flex items-center gap-1.5">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--accent-live)] opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[var(--accent-live)]" />
          </span>
          {t("room.connected")} · {t("room.participants", { count: participants.length })}
        </span>
      )}
      {(state === ConnectionState.Reconnecting || state === ConnectionState.SignalReconnecting) && (
        <span className="inline-flex items-center gap-1.5 text-amber-300">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> {t("room.reconnecting")}
        </span>
      )}
      {raised > 0 && (
        <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5">
          <Hand className="h-3.5 w-3.5" /> {raised}
        </span>
      )}
      {audioOnly && <span className="rounded-full bg-white/10 px-2 py-0.5">{t("room.audioOnly")}</span>}
    </div>
  );
}

function RaiseHandButton() {
  const t = useTranslations("live");
  const { localParticipant } = useLocalParticipant();
  const [raised, setRaised] = useState(false);

  const toggle = async () => {
    if (!localParticipant) return;
    const next = !raised;
    setRaised(next);
    try {
      await localParticipant.setAttributes({ sml_hand_raised: next ? "1" : "0" });
    } catch {
      /* attribute sync is best-effort */
    }
  };

  return (
    <button
      type="button"
      onClick={() => void toggle()}
      aria-pressed={raised}
      className={`lk-button ${raised ? "sml-hand-raised" : ""}`}
      title={t("room.raiseHand")}
    >
      <Hand className="h-4 w-4" />
      <span className="hidden sm:inline">{t("room.raiseHand")}</span>
    </button>
  );
}

export function LiveStage({
  token,
  serverUrl,
  title,
  audioOnly,
  videoEnabled = true,
  audioEnabled = true,
  onLeave,
  sidePanel,
}: {
  token: string;
  serverUrl: string;
  title: string;
  audioOnly?: boolean;
  videoEnabled?: boolean;
  audioEnabled?: boolean;
  onLeave: () => void;
  sidePanel?: ReactNode;
}) {
  const t = useTranslations("live");
  const [error, setError] = useState<string | null>(null);
  const [left, setLeft] = useState(false);

  if (!serverUrl) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-2xl bg-[#17142B] px-6 py-16 text-center text-white">
        <VideoOff className="h-10 w-10 text-white/60" />
        <p className="font-semibold">{t("room.serverNotConfiguredTitle")}</p>
        <p className="max-w-md text-sm text-white/70">{t("room.serverNotConfigured")}</p>
        <Button variant="outline" onClick={onLeave}>{t("room.back")}</Button>
      </div>
    );
  }

  if (error || left) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-2xl bg-[#17142B] px-6 py-16 text-center text-white">
        <AlertTriangle className="h-10 w-10 text-amber-400" />
        <p className="font-semibold">{error ? t("room.connectionFailedTitle") : t("room.leftTitle")}</p>
        <p className="max-w-md text-sm text-white/70">{error ?? t("room.left")}</p>
        <Button variant="outline" onClick={onLeave}>{t("room.back")}</Button>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl bg-[#17142B] shadow-lg" data-lk-theme="default">
      <div className="flex items-center justify-between gap-3 px-4 py-2.5">
        <p className="min-w-0 truncate text-sm font-semibold text-white">{title}</p>
        {/* Status needs the room context — rendered again inside; this slot keeps layout stable */}
        <span className="text-xs text-white/50">{t("room.poweredBy")}</span>
      </div>
      <div className="flex flex-col lg:flex-row">
        <div className="min-w-0 flex-1">
          <LiveKitRoom
            token={token}
            serverUrl={serverUrl}
            connect
            video={!audioOnly && videoEnabled}
            audio={audioEnabled}
            data-lk-theme="default"
            style={{ height: "min(62vh, 560px)" }}
            onDisconnected={() => setLeft(true)}
            onError={(e) => setError(e.message)}
          >
            <RoomAudioRenderer />
            <div className="flex h-full flex-col">
              <div className="px-4 pt-1">
                <StageStatus audioOnly={audioOnly} />
              </div>
              <div className="min-h-0 flex-1">
                <StageGrid />
              </div>
              <div className="flex items-center justify-center gap-1 pb-1">
                <ControlBar
                  controls={{ microphone: true, camera: !audioOnly, screenShare: !audioOnly, chat: false, leave: true }}
                />
                <RaiseHandButton />
              </div>
            </div>
          </LiveKitRoom>
        </div>
        {sidePanel && (
          <div className="flex max-h-[420px] w-full flex-col border-t border-white/10 lg:max-h-none lg:w-80 lg:border-s lg:border-t-0">
            {sidePanel}
          </div>
        )}
      </div>
    </div>
  );
}
