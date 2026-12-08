"use client";
import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { ArrowRight, CalendarClock, ClipboardList, MessagesSquare } from "lucide-react";
import { Button, Card, Skeleton } from "@/src/shared/ui";
import { useShell } from "@/src/widgets/app-shell";
import {
  fetchLiveSessions,
  fetchSessionAttendance,
  joinLiveSession,
  type JoinResult,
  type LiveSession,
} from "@/src/entities/live-session";
import {
  ensureCourseConversation,
  ensureGroupConversation,
  type Conversation,
} from "@/src/entities/conversation";
import { fetchMembers } from "@/src/entities/tenant";
import { PreJoin, type PreJoinChoices } from "@/src/features/join-live";
import { ChatThread } from "@/src/widgets/chat-panel";
import type { ApiError } from "@/src/shared/api";

// LiveKit touches browser APIs at import time — load the stage client-side only.
const LiveStage = dynamic(() => import("@/src/widgets/live-stage").then((m) => m.LiveStage), {
  ssr: false,
  loading: () => (
    <div className="flex h-64 items-center justify-center rounded-2xl bg-[#17142B] text-sm text-white/70">
      …
    </div>
  ),
});

function useNow(stepMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const iv = setInterval(() => setNow(Date.now()), stepMs);
    return () => clearInterval(iv);
  }, [stepMs]);
  return now;
}

/** Side chat for a session: the auto conversation of its course/group. */
function RoomChat({ session, names, canModerate }: { session: LiveSession; names: Record<string, string>; canModerate: boolean }) {
  const t = useTranslations("live");
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = session.course_id
          ? await ensureCourseConversation(session.course_id)
          : session.group_id
            ? await ensureGroupConversation(session.group_id)
            : null;
        if (!cancelled) {
          if (res) setConversation(res.conversation);
          else setFailed(true);
        }
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [session.course_id, session.group_id]);

  if (failed) {
    return <p className="p-4 text-sm text-white/70">{t("room.chatUnavailable")}</p>;
  }
  if (!conversation) {
    return (
      <div className="space-y-2 p-4" aria-label={t("room.chatLoading")}>
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-2/3" />
      </div>
    );
  }
  return (
    <div className="flex h-full min-h-[380px] flex-col bg-background text-foreground lg:min-h-0">
      <ChatThread conversation={conversation} names={names} canModerate={canModerate} onStartCall={() => {}} compact />
    </div>
  );
}

function AttendancePanel({ sessionId, names }: { sessionId: string; names: Record<string, string> }) {
  const t = useTranslations("live");
  const locale = useLocale();
  const query = useQuery({
    queryKey: ["live", "attendance", sessionId],
    queryFn: () => fetchSessionAttendance(sessionId),
    retry: false,
    refetchInterval: 20_000,
  });
  const timeFmt = useMemo(
    () => new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", { hour: "numeric", minute: "2-digit" }),
    [locale]
  );
  if (query.isLoading) return <Skeleton className="m-4 h-24" />;
  if (query.isError) return <p className="p-4 text-sm text-white/70">{t("room.attendanceFailed")}</p>;
  const rows = query.data?.attendance ?? [];
  if (rows.length === 0) return <p className="p-4 text-sm text-white/70">{t("room.attendanceEmpty")}</p>;
  return (
    <ul className="divide-y divide-white/10 overflow-y-auto p-2">
      {rows.map((r, i) => (
        <li key={`${r.user_id}-${i}`} className="flex items-center justify-between gap-2 px-2 py-2 text-sm text-white">
          <span className="min-w-0 truncate">{names[r.user_id] ?? r.user_id}</span>
          <span className="shrink-0 text-xs text-white/60">
            {timeFmt.format(new Date(r.joined_at))}
            {r.duration_seconds != null && ` · ${Math.round(r.duration_seconds / 60)} ${t("room.minutesShort")}`}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function LiveRoomPage() {
  const params = useParams<{ id: string }>();
  const sessionId = params?.id ?? "";
  const t = useTranslations("live");
  const locale = useLocale();
  const { user, isStaff } = useShell();
  const now = useNow();

  const sessionsQuery = useQuery({ queryKey: ["live", "sessions"], queryFn: fetchLiveSessions, retry: false });
  const membersQuery = useQuery({ queryKey: ["tenancy", "members"], queryFn: fetchMembers, retry: false });

  const session = sessionsQuery.data?.sessions.find((s) => s.id === sessionId) ?? null;
  const names = useMemo(() => {
    const map: Record<string, string> = { [user.id]: user.name };
    for (const m of membersQuery.data?.members ?? []) if (m.name) map[m.user_id] = m.name;
    return map;
  }, [membersQuery.data, user]);

  const [joinResult, setJoinResult] = useState<JoinResult | null>(null);
  const [choices, setChoices] = useState<PreJoinChoices>({ videoEnabled: true, audioEnabled: true });
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [panel, setPanel] = useState<"chat" | "attendance">("chat");

  const opens = session ? new Date(session.join_opens_at).getTime() : 0;
  const ends = session ? new Date(session.ends_at).getTime() : 0;
  const inWindow = !!session && now >= opens && now < ends && session.status !== "cancelled" && session.status !== "ended";
  const tooEarly = !!session && now < opens;
  const isOver = !!session && (now >= ends || session.status === "ended" || session.status === "cancelled");

  const dateFmt = useMemo(
    () =>
      new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", {
        weekday: "long",
        day: "numeric",
        month: "long",
        hour: "numeric",
        minute: "2-digit",
      }),
    [locale]
  );

  const handleJoin = async (c: PreJoinChoices) => {
    if (!session) return;
    setChoices(c);
    setJoining(true);
    setJoinError(null);
    try {
      const res = await joinLiveSession(session.id);
      setJoinResult(res);
    } catch (e) {
      const err = e as ApiError;
      setJoinError(
        err.code === "SESSION_NOT_STARTED"
          ? t("room.errorNotStarted")
          : err.code === "SESSION_ENDED"
            ? t("room.errorEnded")
            : err.code === "SESSION_CANCELLED"
              ? t("room.errorCancelled")
              : err.code === "NOT_A_PARTICIPANT"
                ? t("room.errorNotParticipant")
                : t("room.errorJoinFailed")
      );
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="space-y-4">
      <Link href="/app/live" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
        <ArrowRight className="h-4 w-4 rtl:-scale-x-100" /> {t("room.backToList")}
      </Link>

      {sessionsQuery.isLoading && (
        <div className="space-y-3" aria-label={t("room.loading")}>
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-72 w-full" />
        </div>
      )}

      {sessionsQuery.isError && (
        <Card className="p-6 text-center">
          <p className="text-sm text-muted-foreground">{t("room.loadFailed")}</p>
          <Button variant="outline" className="mt-3" onClick={() => void sessionsQuery.refetch()}>
            {t("room.retry")}
          </Button>
        </Card>
      )}

      {!sessionsQuery.isLoading && !sessionsQuery.isError && !session && (
        <Card className="p-6 text-center">
          <p className="font-semibold">{t("room.notFoundTitle")}</p>
          <p className="mt-1 text-sm text-muted-foreground">{t("room.notFound")}</p>
        </Card>
      )}

      {session && !joinResult && (
        <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
          <Card className="p-5">
            <h1 className="text-xl font-bold">{session.title}</h1>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
              <CalendarClock className="h-4 w-4" /> {dateFmt.format(new Date(session.scheduled_at))} · {session.duration_minutes}{" "}
              {t("room.minutesShort")}
            </p>
            {session.teacher_user_id && names[session.teacher_user_id] && (
              <p className="mt-1 text-sm text-muted-foreground">
                {t("card.teacher")}: {names[session.teacher_user_id]}
              </p>
            )}
            <div className="mt-4">
              {isOver ? (
                <p className="rounded-xl bg-background px-4 py-3 text-center text-sm font-medium" role="note">
                  {session.status === "cancelled" ? t("room.cancelledNote") : t("room.endedNote")}
                </p>
              ) : tooEarly ? (
                <div className="rounded-xl bg-background px-4 py-3 text-center" role="note">
                  <p className="text-sm font-medium">{t("room.tooEarlyTitle")}</p>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-primary" dir="ltr">
                    {(() => {
                      const diff = Math.max(0, opens - now);
                      const h = Math.floor(diff / 3_600_000);
                      const m = Math.floor((diff % 3_600_000) / 60_000);
                      const s = Math.floor((diff % 60_000) / 1000);
                      return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
                    })()}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">{t("room.tooEarlyNote")}</p>
                </div>
              ) : (
                <p className="rounded-xl bg-teal-50 px-4 py-3 text-center text-sm font-medium text-teal-800 dark:bg-teal-950/40 dark:text-teal-200" role="note">
                  {t("room.windowOpen")}
                </p>
              )}
            </div>
            <p className="mt-4 text-xs leading-relaxed text-muted-foreground">{t("room.prejoinNote")}</p>
          </Card>

          <Card className="p-4">
            <h2 className="mb-3 text-sm font-bold">{t("prejoin.title")}</h2>
            <PreJoin joining={joining} joinError={joinError} joinDisabled={!inWindow} onJoin={(c) => void handleJoin(c)} />
            {!inWindow && (
              <p className="mt-2 text-center text-xs font-medium text-muted-foreground">
                {isOver ? t("room.endedNote") : t("room.joinDisabledNote")}
              </p>
            )}
          </Card>
        </div>
      )}

      {session && joinResult && (
        <LiveStage
          token={joinResult.token}
          serverUrl={joinResult.url}
          title={session.title}
          videoEnabled={choices.videoEnabled}
          audioEnabled={choices.audioEnabled}
          onLeave={() => setJoinResult(null)}
          sidePanel={
            <div className="flex h-full flex-col bg-[#1C1930]">
              <div className="flex gap-1 border-b border-white/10 p-2" role="tablist" aria-label={t("room.panelLabel")}>
                <button
                  type="button"
                  role="tab"
                  aria-selected={panel === "chat"}
                  onClick={() => setPanel("chat")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${panel === "chat" ? "bg-primary text-white" : "text-white/70 hover:bg-white/10"}`}
                >
                  <MessagesSquare className="h-3.5 w-3.5" /> {t("room.chatTab")}
                </button>
                {isStaff && (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={panel === "attendance"}
                    onClick={() => setPanel("attendance")}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${panel === "attendance" ? "bg-primary text-white" : "text-white/70 hover:bg-white/10"}`}
                  >
                    <ClipboardList className="h-3.5 w-3.5" /> {t("room.attendanceTab")}
                  </button>
                )}
              </div>
              <div className="min-h-0 flex-1 overflow-hidden">
                {panel === "chat" ? (
                  <RoomChat session={session} names={names} canModerate={isStaff} />
                ) : (
                  <AttendancePanel sessionId={session.id} names={names} />
                )}
              </div>
            </div>
          }
        />
      )}
    </div>
  );
}
