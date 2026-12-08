"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Camera, CameraOff, Mic, MicOff, Video } from "lucide-react";
import { Button } from "@/src/shared/ui";

export type PreJoinChoices = { videoEnabled: boolean; audioEnabled: boolean };

/**
 * Pre-join check (phase 6): real local preview via getUserMedia, camera/mic
 * toggles and device pickers (enumerateDevices). Nothing here touches the
 * network — joining (and the backend token request) happens on submit, and
 * only inside the backend's entry window, which the parent enforces.
 */
export function PreJoin({
  joining,
  joinError,
  joinDisabled,
  onJoin,
}: {
  joining: boolean;
  joinError: string | null;
  joinDisabled?: boolean;
  onJoin: (choices: PreJoinChoices) => void;
}) {
  const t = useTranslations("live");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [mics, setMics] = useState<MediaDeviceInfo[]>([]);
  const [cameraId, setCameraId] = useState<string>("");
  const [micId, setMicId] = useState<string>("");
  const [mediaError, setMediaError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setMediaError(t("prejoin.unsupported"));
          return;
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: videoEnabled ? (cameraId ? { deviceId: { exact: cameraId } } : true) : false,
          audio: audioEnabled ? (micId ? { deviceId: { exact: micId } } : true) : false,
        });
        if (cancelled) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        streamRef.current?.getTracks().forEach((tr) => tr.stop());
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
        const devices = await navigator.mediaDevices.enumerateDevices();
        setCameras(devices.filter((d) => d.kind === "videoinput"));
        setMics(devices.filter((d) => d.kind === "audioinput"));
        setMediaError(null);
      } catch {
        if (!cancelled) setMediaError(t("prejoin.permissionDenied"));
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoEnabled, audioEnabled, cameraId, micId]);

  useEffect(
    () => () => {
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    },
    []
  );

  const stopPreview = () => {
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
  };

  return (
    <div className="space-y-4">
      <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-[#17142B]">
        {videoEnabled ? (
          <video ref={videoRef} autoPlay playsInline muted className="h-full w-full -scale-x-100 object-cover" />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-white/70">
            <CameraOff className="h-10 w-10" />
            <span className="text-sm">{t("prejoin.cameraOff")}</span>
          </div>
        )}
        <div className="absolute bottom-3 start-3 flex gap-2">
          <button
            type="button"
            onClick={() => setAudioEnabled((v) => !v)}
            aria-pressed={audioEnabled}
            aria-label={t("prejoin.toggleMic")}
            className={`flex h-10 w-10 items-center justify-center rounded-full text-white transition ${audioEnabled ? "bg-white/20 hover:bg-white/30" : "bg-[var(--accent-live)]"}`}
          >
            {audioEnabled ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
          </button>
          <button
            type="button"
            onClick={() => setVideoEnabled((v) => !v)}
            aria-pressed={videoEnabled}
            aria-label={t("prejoin.toggleCamera")}
            className={`flex h-10 w-10 items-center justify-center rounded-full text-white transition ${videoEnabled ? "bg-white/20 hover:bg-white/30" : "bg-[var(--accent-live)]"}`}
          >
            {videoEnabled ? <Camera className="h-5 w-5" /> : <CameraOff className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mediaError && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-200" role="alert">
          {mediaError}
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="mb-1 block font-medium">{t("prejoin.camera")}</span>
          <select
            value={cameraId}
            onChange={(e) => setCameraId(e.target.value)}
            className="min-h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm outline-none focus:border-primary"
          >
            <option value="">{t("prejoin.defaultDevice")}</option>
            {cameras.map((d, i) => (
              <option key={d.deviceId || i} value={d.deviceId}>
                {d.label || `${t("prejoin.camera")} ${i + 1}`}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium">{t("prejoin.microphone")}</span>
          <select
            value={micId}
            onChange={(e) => setMicId(e.target.value)}
            className="min-h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm outline-none focus:border-primary"
          >
            <option value="">{t("prejoin.defaultDevice")}</option>
            {mics.map((d, i) => (
              <option key={d.deviceId || i} value={d.deviceId}>
                {d.label || `${t("prejoin.microphone")} ${i + 1}`}
              </option>
            ))}
          </select>
        </label>
      </div>

      {joinError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-200" role="alert">
          {joinError}
        </p>
      )}

      <Button
        className="w-full"
        disabled={joining || joinDisabled}
        onClick={() => {
          stopPreview();
          onJoin({ videoEnabled, audioEnabled });
        }}
      >
        <Video className="me-2 h-4 w-4" />
        {joining ? t("prejoin.joining") : t("prejoin.join")}
      </Button>
      <p className="text-center text-xs text-muted-foreground">{t("prejoin.deviceNote")}</p>
    </div>
  );
}
