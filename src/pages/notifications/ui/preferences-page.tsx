"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ArrowRight, BellRing } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Skeleton } from "@/src/shared/ui";
import { firstApiError } from "@/src/features/link-guardian";
import { fetchGuardianChildren } from "@/src/entities/guardian";
import {
  NOTIFICATION_CHANNELS,
  NOTIFICATION_TYPES,
  fetchNotificationPreferences,
  updateGuardianAlertSettings,
  updateNotificationPreferences,
} from "@/src/entities/notification";

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${checked ? "bg-primary" : "bg-border"}`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? "start-[22px]" : "start-0.5"}`}
      />
    </button>
  );
}

const keyOf = (channel: string, type: string) => `${channel}|${type}`;

/**
 * Notification preferences (FR-NTF-03): the backend matrix is
 * channel × ('*' + every type), default enabled. The screen edits one
 * channel at a time (master "all types" switch + per-type switches) and
 * saves ONLY the rows that changed — PUT /notifications/preferences accepts
 * any subset. Email/SMS/push are stub channels on the backend today; the
 * preferences are stored for real and will take effect when providers land.
 */
export function NotificationPreferencesPage() {
  const t = useTranslations("notifications");
  const tc = useTranslations("common");
  const qc = useQueryClient();

  const prefsQ = useQuery({ queryKey: ["notifications", "preferences"], queryFn: fetchNotificationPreferences, retry: false });
  const childrenQ = useQuery({ queryKey: ["guardians", "children"], queryFn: fetchGuardianChildren, retry: false });

  const [channel, setChannel] = useState<string>("in_app");
  const [draft, setDraft] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const serverMap = useMemo(() => {
    const map: Record<string, boolean> = {};
    for (const p of prefsQ.data?.preferences ?? []) map[keyOf(p.channel, p.type)] = p.enabled;
    return map;
  }, [prefsQ.data]);

  useEffect(() => {
    setDraft(serverMap);
  }, [serverMap]);

  const changedRows = useMemo(
    () =>
      Object.entries(draft)
        .filter(([k, v]) => serverMap[k] !== undefined && serverMap[k] !== v)
        .map(([k, enabled]) => {
          const [ch, type] = k.split("|");
          return { channel: ch, type, enabled };
        }),
    [draft, serverMap]
  );

  const save = useMutation({
    mutationFn: () => updateNotificationPreferences(changedRows),
    onSuccess: () => {
      setSaved(true);
      qc.invalidateQueries({ queryKey: ["notifications", "preferences"] });
    },
    onError: (e) => setError(firstApiError(e, tc("connectionError"))),
  });

  // Guardian default low-score threshold (student_user_id = null row).
  const alertSettings = prefsQ.data?.guardian_alert_settings ?? [];
  const defaultSetting = alertSettings.find((s) => s.student_user_id === null);
  const [threshold, setThreshold] = useState("");
  const [thresholdError, setThresholdError] = useState<string | null>(null);
  const [thresholdSaved, setThresholdSaved] = useState(false);
  useEffect(() => {
    setThreshold(String(defaultSetting?.low_score_threshold ?? 50));
  }, [defaultSetting?.low_score_threshold]);

  const saveThreshold = useMutation({
    mutationFn: () => updateGuardianAlertSettings({ student_user_id: null, low_score_threshold: Number(threshold) }),
    onSuccess: () => {
      setThresholdSaved(true);
      qc.invalidateQueries({ queryKey: ["notifications", "preferences"] });
    },
    onError: (e) => setThresholdError(firstApiError(e, tc("connectionError"))),
  });

  const hasChildren = (childrenQ.data?.children.length ?? 0) > 0;
  const typesForChannel = ["*", ...NOTIFICATION_TYPES];

  return (
    <div className="space-y-6">
      <Link href="/app/notifications" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
        <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden /> {t("backToCentre")}
      </Link>

      <div>
        <h1 className="text-2xl font-bold">{t("preferencesTitle")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("preferencesSubtitle")}</p>
      </div>

      <div role="tablist" aria-label={t("preferencesTitle")} className="flex flex-wrap gap-2">
        {NOTIFICATION_CHANNELS.map((ch) => (
          <button
            key={ch}
            role="tab"
            aria-selected={channel === ch}
            onClick={() => setChannel(ch)}
            className={`min-h-10 rounded-full px-4 text-sm font-semibold ${
              channel === ch ? "bg-primary text-white" : "border border-border bg-surface text-muted-foreground"
            }`}
          >
            {t(`channels.${ch}` as "channels.in_app")}
          </button>
        ))}
      </div>

      {prefsQ.isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : prefsQ.isError ? (
        <Card>
          <CardContent className="space-y-3 py-8 text-center">
            <p className="text-muted-foreground">{tc("connectionError")}</p>
            <Button variant="outline" onClick={() => prefsQ.refetch()}>{tc("tryAgain")}</Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="space-y-1 pt-4">
            {channel !== "in_app" && <p className="pb-2 text-xs text-muted-foreground">{t("stubChannelNote")}</p>}
            {typesForChannel.map((type) => {
              const k = keyOf(channel, type);
              const checked = draft[k] ?? true;
              const label = type === "*" ? t("allTypes") : t(`types.${type}` as "types.exam_result");
              return (
                <div key={k} className={`flex items-center gap-3 rounded-lg px-2 py-2.5 ${type === "*" ? "bg-background font-bold" : ""}`}>
                  <span className="flex-1 text-sm">{label}</span>
                  <Toggle checked={checked} onChange={(v) => { setDraft((d) => ({ ...d, [k]: v })); setSaved(false); }} label={label} />
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {error && <p role="alert" className="text-sm text-accent-live">{error}</p>}
      {saved && <p className="text-sm font-semibold text-accent-teal">{t("preferencesSaved")}</p>}
      <Button
        disabled={changedRows.length === 0 || save.isPending}
        onClick={() => {
          setError(null);
          setSaved(false);
          save.mutate();
        }}
      >
        {save.isPending ? t("saving") : t("savePreferences", { count: changedRows.length })}
      </Button>

      {hasChildren && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BellRing className="h-5 w-5 text-primary" aria-hidden /> {t("defaultThresholdTitle")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">{t("defaultThresholdHint")}</p>
            <form
              className="flex items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                setThresholdError(null);
                setThresholdSaved(false);
                const n = Number(threshold);
                if (Number.isInteger(n) && n >= 0 && n <= 100) saveThreshold.mutate();
                else setThresholdError(t("thresholdInvalid"));
              }}
            >
              <div className="flex-1">
                <label htmlFor="default-threshold" className="mb-1 block text-sm font-semibold">{t("thresholdLabel")}</label>
                <Input id="default-threshold" type="number" min={0} max={100} value={threshold} onChange={(e) => setThreshold(e.target.value)} dir="ltr" />
              </div>
              <Button type="submit" disabled={saveThreshold.isPending}>{tc("save")}</Button>
            </form>
            {thresholdError && <p role="alert" className="text-sm text-accent-live">{thresholdError}</p>}
            {thresholdSaved && <p className="text-sm font-semibold text-accent-teal">{t("thresholdSaved")}</p>}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
