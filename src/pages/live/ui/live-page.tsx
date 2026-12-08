"use client";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { BellRing, CalendarPlus, Clock, Radio, Video, XCircle } from "lucide-react";
import { Badge, Button, Card, Modal, Skeleton } from "@/src/shared/ui";
import { useShell } from "@/src/widgets/app-shell";
import {
  cancelLiveSession,
  fetchLiveReminders,
  fetchLiveSessions,
  type LiveSession,
} from "@/src/entities/live-session";
import { fetchCourses, fetchGroups } from "@/src/entities/course";
import { fetchMembers } from "@/src/entities/tenant";
import { ScheduleLiveForm } from "@/src/features/schedule-live";
import { useRealtimeStatus } from "@/src/shared/realtime";

function useNow(stepMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const iv = setInterval(() => setNow(Date.now()), stepMs);
    return () => clearInterval(iv);
  }, [stepMs]);
  return now;
}

function formatCountdown(ms: number, t: (k: string, v?: Record<string, number>) => string): string {
  if (ms <= 0) return t("card.now");
  const totalSec = Math.floor(ms / 1000);
  const d = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (d > 0) return t("card.countdownDays", { d, h });
  if (h > 0) return t("card.countdownHours", { h, m });
  if (m > 0) return t("card.countdownMinutes", { m, s });
  return t("card.countdownSeconds", { s });
}

function SessionCard({
  session,
  courseName,
  groupName,
  teacherName,
  isStaff,
  onCancel,
}: {
  session: LiveSession;
  courseName?: string;
  groupName?: string;
  teacherName?: string;
  isStaff: boolean;
  onCancel: (s: LiveSession) => void;
}) {
  const t = useTranslations("live");
  const locale = useLocale();
  const now = useNow();
  const start = new Date(session.scheduled_at).getTime();
  const opens = new Date(session.join_opens_at).getTime();
  const ends = new Date(session.ends_at).getTime();
  const isLive = session.status === "live" || (now >= opens && now < ends && session.status !== "ended");
  const canJoin = now >= opens && now < ends;
  const ended = session.status === "ended" || now >= ends;

  const dateFmt = useMemo(
    () =>
      new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", {
        weekday: "short",
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
      }),
    [locale]
  );

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-bold leading-snug">{session.title}</h3>
        {isLive ? (
          <Badge variant="live">
            <span className="relative flex h-2 w-2">
              <span className="absolute h-full w-full animate-ping rounded-full bg-white opacity-75" />
              <span className="relative h-2 w-2 rounded-full bg-white" />
            </span>
            {t("card.liveNow")}
          </Badge>
        ) : ended ? (
          <Badge variant="outline">{t("card.ended")}</Badge>
        ) : (
          <Badge variant="primary">{t("card.scheduled")}</Badge>
        )}
      </div>
      <div className="space-y-1 text-sm text-muted-foreground">
        <p className="flex items-center gap-1.5">
          <Clock className="h-4 w-4 shrink-0" /> {dateFmt.format(new Date(session.scheduled_at))} · {session.duration_minutes} {t("card.minutes")}
        </p>
        {(courseName || groupName) && (
          <p className="truncate">
            {courseName ? `${t("card.course")}: ${courseName}` : `${t("card.group")}: ${groupName}`}
          </p>
        )}
        {teacherName && <p className="truncate">{t("card.teacher")}: {teacherName}</p>}
        {!ended && (
          <p className="font-medium text-foreground">
            {canJoin ? t("card.joinOpen") : `${t("card.startsIn")} ${formatCountdown(start - now, t)}`}
          </p>
        )}
      </div>
      <div className="mt-auto flex gap-2">
        <Link
          href={`/app/live/${session.id}`}
          aria-disabled={ended}
          className={`inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition ${
            ended
              ? "pointer-events-none bg-background text-muted-foreground"
              : isLive
                ? "bg-accent-live text-white hover:opacity-90"
                : "bg-primary text-primary-foreground hover:bg-primary-deep"
          }`}
        >
          <Video className="h-4 w-4" />
          {isLive ? t("card.joinNow") : t("card.openRoom")}
        </Link>
        {isStaff && !ended && (
          <Button variant="outline" size="sm" onClick={() => onCancel(session)} aria-label={t("card.cancel")}>
            <XCircle className="h-4 w-4" />
          </Button>
        )}
      </div>
    </Card>
  );
}

export function LivePage() {
  const t = useTranslations("live");
  const { isStaff } = useShell();
  const queryClient = useQueryClient();
  const realtimeStatus = useRealtimeStatus();
  const [showSchedule, setShowSchedule] = useState(false);

  const sessionsQuery = useQuery({
    queryKey: ["live", "sessions"],
    queryFn: fetchLiveSessions,
    retry: false,
    refetchInterval: realtimeStatus === "connected" ? 30_000 : 15_000,
  });
  const coursesQuery = useQuery({ queryKey: ["academics", "courses"], queryFn: fetchCourses, retry: false });
  const groupsQuery = useQuery({ queryKey: ["academics", "groups"], queryFn: fetchGroups, retry: false });
  const membersQuery = useQuery({ queryKey: ["tenancy", "members"], queryFn: fetchMembers, retry: false });
  const remindersQuery = useQuery({
    queryKey: ["live", "reminders"],
    queryFn: fetchLiveReminders,
    retry: false,
  });

  const courseNames = useMemo(
    () => Object.fromEntries((coursesQuery.data?.courses ?? []).map((c) => [c.id, c.title])),
    [coursesQuery.data]
  );
  const groupNames = useMemo(
    () => Object.fromEntries((groupsQuery.data?.groups ?? []).map((g) => [g.id, g.name])),
    [groupsQuery.data]
  );
  const memberNames = useMemo(
    () => Object.fromEntries((membersQuery.data?.members ?? []).map((m) => [m.user_id, m.name ?? ""])),
    [membersQuery.data]
  );

  const sessions = sessionsQuery.data?.sessions ?? [];
  const reminders = (remindersQuery.data?.notifications ?? []).filter(
    (n) => n.type === "live_reminder" && n.data?.session_id
  );

  const cancelMutation = useMutation({
    mutationFn: (s: LiveSession) => cancelLiveSession(s.id),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["live", "sessions"] }),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <Radio className="h-6 w-6 text-[var(--accent-live)]" /> {t("title")}
          </h1>
          <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>
        {isStaff && (
          <Button onClick={() => setShowSchedule(true)}>
            <CalendarPlus className="me-1.5 h-4 w-4" /> {t("schedule")}
          </Button>
        )}
      </div>

      {reminders.length > 0 && (
        <section aria-label={t("reminders.title")} className="space-y-2">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <BellRing className="h-4 w-4 text-[var(--accent-live)]" /> {t("reminders.title")}
          </h2>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {reminders.slice(0, 6).map((n) => (
              <Link
                key={n.id}
                href={`/app/live/${n.data.session_id}`}
                className="rounded-xl border border-border bg-surface px-3 py-2.5 text-sm transition hover:border-primary"
              >
                <span className="block truncate font-semibold">{n.title ?? t("reminders.fallbackTitle")}</span>
                <span className="block truncate text-xs text-muted-foreground">{n.body ?? ""}</span>
                <span className="mt-1 inline-block text-xs font-semibold text-primary">{t("reminders.openRoom")} ←</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {sessionsQuery.isLoading && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label={t("list.loading")}>
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-44 w-full" />
        </div>
      )}
      {sessionsQuery.isError && (
        <Card className="p-6 text-center">
          <p className="text-sm text-muted-foreground">{t("list.loadFailed")}</p>
          <Button variant="outline" className="mt-3" onClick={() => void sessionsQuery.refetch()}>
            {t("list.retry")}
          </Button>
        </Card>
      )}
      {!sessionsQuery.isLoading && !sessionsQuery.isError && sessions.length === 0 && (
        <Card className="p-8 text-center">
          <Video className="mx-auto h-10 w-10 text-muted-foreground" />
          <p className="mt-2 font-semibold">{t("list.emptyTitle")}</p>
          <p className="text-sm text-muted-foreground">{t("list.empty")}</p>
        </Card>
      )}
      {sessions.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {sessions.map((s) => (
            <SessionCard
              key={s.id}
              session={s}
              courseName={s.course_id ? courseNames[s.course_id] : undefined}
              groupName={s.group_id ? groupNames[s.group_id] : undefined}
              teacherName={memberNames[s.teacher_user_id]}
              isStaff={isStaff}
              onCancel={(sess) => cancelMutation.mutate(sess)}
            />
          ))}
        </div>
      )}

      <Modal open={showSchedule} onClose={() => setShowSchedule(false)} title={t("form.title2")}>
        <ScheduleLiveForm onDone={() => setShowSchedule(false)} />
      </Modal>
    </div>
  );
}
