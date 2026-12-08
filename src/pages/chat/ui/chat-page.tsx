"use client";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Flag, MessageSquarePlus, Wifi, WifiOff } from "lucide-react";
import { Badge, Button, Card, Input, Modal, Skeleton } from "@/src/shared/ui";
import { useShell } from "@/src/widgets/app-shell";
import { ChatThread } from "@/src/widgets/chat-panel";
import {
  createDirectConversation,
  createGroupConversation,
  ensureCourseConversation,
  ensureGroupConversation,
  fetchConversations,
  fetchMessageReports,
  resolveMessageReport,
  type Conversation,
} from "@/src/entities/conversation";
import { fetchMembers } from "@/src/entities/tenant";
import { fetchCourses, fetchGroups } from "@/src/entities/course";
import { startCall } from "@/src/entities/live-session";
import { POLLING_INTERVAL_MS, useRealtimeStatus } from "@/src/shared/realtime";
import { ActiveCallWindow, IncomingCallPrompt, useCallStore } from "@/src/features/join-live";
import type { ApiError } from "@/src/shared/api";

export function ChatPage() {
  const t = useTranslations("chat");
  const { user, isStaff } = useShell();
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const realtimeStatus = useRealtimeStatus();
  const setActiveCall = useCallStore((s) => s.setActive);

  const [selectedId, setSelectedId] = useState<string | null>(searchParams?.get("c") ?? null);
  const [showNew, setShowNew] = useState(false);
  const [newMode, setNewMode] = useState<"direct" | "group" | "course">("direct");
  const [groupTitle, setGroupTitle] = useState("");
  const [groupMembers, setGroupMembers] = useState<string[]>([]);
  const [showReports, setShowReports] = useState(false);
  const [callError, setCallError] = useState<string | null>(null);

  const conversationsQuery = useQuery({
    queryKey: ["chat", "conversations"],
    queryFn: fetchConversations,
    retry: false,
    refetchInterval: realtimeStatus === "connected" ? false : POLLING_INTERVAL_MS,
  });
  const membersQuery = useQuery({ queryKey: ["tenancy", "members"], queryFn: fetchMembers, retry: false });
  const reportsQuery = useQuery({
    queryKey: ["chat", "reports"],
    queryFn: fetchMessageReports,
    enabled: isStaff && showReports,
    retry: false,
  });

  const names = useMemo(() => {
    const map: Record<string, string> = { [user.id]: user.name };
    for (const m of membersQuery.data?.members ?? []) {
      if (m.name) map[m.user_id] = m.name;
    }
    return map;
  }, [membersQuery.data, user]);

  const conversations = conversationsQuery.data?.conversations ?? [];
  const selected = conversations.find((c) => c.id === selectedId) ?? null;

  const openConversation = (c: Conversation) => {
    setSelectedId(c.id);
    void queryClient.invalidateQueries({ queryKey: ["chat", "messages", c.id] });
  };

  const createMutation = useMutation({
    mutationFn: async ({ kind, payload }: { kind: "direct" | "group" | "course" | "academic-group"; payload: string }) => {
      if (kind === "direct") return (await createDirectConversation(payload)).conversation;
      if (kind === "group")
        return (await createGroupConversation({ title: groupTitle.trim(), participant_ids: groupMembers })).conversation;
      if (kind === "course") return (await ensureCourseConversation(payload)).conversation;
      return (await ensureGroupConversation(payload)).conversation;
    },
    onSuccess: (conversation) => {
      void queryClient.invalidateQueries({ queryKey: ["chat", "conversations"] });
      setShowNew(false);
      setGroupTitle("");
      setGroupMembers([]);
      openConversation(conversation);
    },
  });

  const resolveMutation = useMutation({
    mutationFn: (args: { id: string; status: "actioned" | "dismissed"; delete_message?: boolean }) =>
      resolveMessageReport(args.id, { status: args.status, delete_message: args.delete_message }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["chat", "reports"] }),
  });

  const handleStartCall = async (conversation: Conversation, type: "audio" | "video") => {
    setCallError(null);
    const otherId = conversation.participants.find((id) => id !== user.id);
    try {
      const res = await startCall(
        conversation.type === "direct" && otherId
          ? { callee_id: otherId, conversation_id: conversation.id, type }
          : { conversation_id: conversation.id, type }
      );
      setActiveCall({
        call: res.call,
        token: res.token,
        url: res.url,
        room: res.room,
        peerName: conversation.type === "direct" ? (names[otherId ?? ""] ?? t("thread.directFallback")) : (conversation.title ?? t("thread.groupFallback")),
      });
    } catch (e) {
      const err = e as ApiError;
      setCallError(
        err.code === "STUDENT_CALLS_DISABLED" ? t("call.callsDisabled") : err.code === "FORBIDDEN" ? t("call.forbidden") : t("call.failed")
      );
    }
  };

  const coursesQuery = useQuery({ queryKey: ["academics", "courses"], queryFn: fetchCourses, enabled: showNew, retry: false });
  const groupsQuery = useQuery({ queryKey: ["academics", "groups"], queryFn: fetchGroups, enabled: showNew, retry: false });
  const otherMembers = (membersQuery.data?.members ?? []).filter((m) => m.user_id !== user.id);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t("title")}</h1>
          <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
              realtimeStatus === "connected"
                ? "bg-teal-50 text-teal-700 dark:bg-teal-950/40 dark:text-teal-300"
                : "bg-background text-muted-foreground"
            }`}
            title={t(`realtime.${realtimeStatus}`)}
          >
            {realtimeStatus === "connected" ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {t(`realtime.${realtimeStatus}`)}
          </span>
          {isStaff && (
            <Button variant="outline" size="sm" onClick={() => setShowReports((v) => !v)} aria-expanded={showReports}>
              <Flag className="me-1.5 h-4 w-4" /> {t("reports.title")}
            </Button>
          )}
          <Button size="sm" onClick={() => setShowNew(true)}>
            <MessageSquarePlus className="me-1.5 h-4 w-4" /> {t("list.new")}
          </Button>
        </div>
      </div>

      {realtimeStatus !== "connected" && (
        <p className="rounded-lg bg-background px-3 py-2 text-xs text-muted-foreground" role="note">
          {t("realtime.fallbackNote")}
        </p>
      )}
      {callError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-200" role="alert">
          {callError}
        </p>
      )}

      {showReports && isStaff && (
        <Card className="p-4">
          <h2 className="mb-2 font-bold">{t("reports.title")}</h2>
          {reportsQuery.isLoading && <Skeleton className="h-16 w-full" />}
          {reportsQuery.isError && <p className="text-sm text-muted-foreground">{t("reports.loadFailed")}</p>}
          {reportsQuery.data && reportsQuery.data.reports.length === 0 && (
            <p className="text-sm text-muted-foreground">{t("reports.empty")}</p>
          )}
          <ul className="divide-y divide-border">
            {reportsQuery.data?.reports.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                <Badge variant={r.status === "pending" ? "live" : "outline"}>{t(`reports.status.${r.status}`)}</Badge>
                <span className="min-w-0 flex-1 truncate">
                  {r.reason} <span className="text-xs text-muted-foreground">· {names[r.reporter_id] ?? ""}</span>
                </span>
                {r.status === "pending" && (
                  <>
                    <Button size="sm" variant="outline" onClick={() => resolveMutation.mutate({ id: r.id, status: "actioned", delete_message: true })}>
                      {t("reports.actionDelete")}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => resolveMutation.mutate({ id: r.id, status: "dismissed" })}>
                      {t("reports.dismiss")}
                    </Button>
                  </>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="grid overflow-hidden rounded-2xl border border-border md:grid-cols-[320px_1fr]" style={{ height: "calc(100dvh - 240px)", minHeight: 420 }}>
        {/* Conversation list */}
        <div className={`flex min-h-0 flex-col border-border bg-surface ${selected ? "hidden md:flex" : "flex"} md:border-e`}>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {conversationsQuery.isLoading && (
              <div className="space-y-2 p-3" aria-label={t("list.loading")}>
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            )}
            {conversationsQuery.isError && (
              <div className="p-4 text-center">
                <p className="text-sm text-muted-foreground">{t("list.loadFailed")}</p>
                <Button variant="outline" size="sm" className="mt-2" onClick={() => void conversationsQuery.refetch()}>
                  {t("list.retry")}
                </Button>
              </div>
            )}
            {!conversationsQuery.isLoading && conversations.length === 0 && !conversationsQuery.isError && (
              <p className="p-4 text-center text-sm text-muted-foreground">{t("list.empty")}</p>
            )}
            <ul className="divide-y divide-border">
              {conversations.map((c) => {
                const otherId = c.participants.find((id) => id !== user.id);
                const label =
                  c.title ?? (c.type === "direct" ? (names[otherId ?? ""] ?? t("thread.directFallback")) : t("thread.groupFallback"));
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => openConversation(c)}
                      aria-current={selectedId === c.id}
                      className={`flex w-full items-center gap-2 px-3 py-2.5 text-start transition hover:bg-background ${selectedId === c.id ? "bg-background" : ""}`}
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
                        {(label ?? "?").slice(0, 1)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-semibold">{label}</span>
                          <span className="shrink-0 text-[10px] text-muted-foreground">
                            {c.last_message?.created_at
                              ? new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "short" }).format(new Date(c.last_message.created_at))
                              : ""}
                          </span>
                        </span>
                        <span className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs text-muted-foreground">
                            {c.last_message
                              ? c.last_message.is_deleted
                                ? t("message.deleted")
                                : (c.last_message.body ?? t("message.attachment"))
                              : t("list.noMessages")}
                          </span>
                          {c.unread_count > 0 && (
                            <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent-teal)] px-1 text-[11px] font-bold text-white">
                              {c.unread_count}
                            </span>
                          )}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        {/* Thread */}
        <div className={`min-h-0 ${selected ? "flex" : "hidden md:flex"} flex-col`}>
          {selected ? (
            <>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="flex items-center gap-1 border-b border-border bg-surface px-3 py-1.5 text-xs font-medium text-primary md:hidden"
              >
                <ArrowRight className="h-3.5 w-3.5 rtl:-scale-x-100" /> {t("list.back")}
              </button>
              <div className="min-h-0 flex-1">
                <ChatThread
                  key={selected.id}
                  conversation={selected}
                  names={names}
                  canModerate={selected.my_role === "admin" || isStaff}
                  onStartCall={(type) => void handleStartCall(selected, type)}
                />
              </div>
            </>
          ) : (
            <div className="flex h-full items-center justify-center p-6 text-center text-sm text-muted-foreground">
              {t("list.pickOne")}
            </div>
          )}
        </div>
      </div>

      {/* New conversation modal */}
      <Modal open={showNew} onClose={() => setShowNew(false)} title={t("new.title")}>
        <div className="mb-3 flex gap-2" role="tablist" aria-label={t("new.title")}>
          {(["direct", "group", "course"] as const).map((mode) => (
            <button
              key={mode}
              role="tab"
              aria-selected={newMode === mode}
              onClick={() => setNewMode(mode)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold ${newMode === mode ? "bg-primary text-white" : "border border-border text-muted-foreground"}`}
            >
              {t(`new.mode.${mode}`)}
            </button>
          ))}
        </div>

        {newMode === "direct" && (
          <ul className="max-h-64 space-y-1 overflow-y-auto">
            {otherMembers.map((m) => (
              <li key={m.user_id}>
                <button
                  type="button"
                  disabled={createMutation.isPending}
                  onClick={() => createMutation.mutate({ kind: "direct", payload: m.user_id })}
                  className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-start text-sm hover:bg-background"
                >
                  <span>{m.name ?? m.mobile ?? m.user_id}</span>
                  <span className="text-xs text-muted-foreground">{t(`new.role.${m.role}`)}</span>
                </button>
              </li>
            ))}
            {otherMembers.length === 0 && <li className="py-3 text-center text-sm text-muted-foreground">{t("new.noMembers")}</li>}
          </ul>
        )}

        {newMode === "group" &&
          (isStaff ? (
            <div className="space-y-3">
              <Input value={groupTitle} onChange={(e) => setGroupTitle(e.target.value)} placeholder={t("new.groupTitle")} aria-label={t("new.groupTitle")} />
              <div className="max-h-48 space-y-1 overflow-y-auto">
                {otherMembers.map((m) => (
                  <label key={m.user_id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-background">
                    <input
                      type="checkbox"
                      checked={groupMembers.includes(m.user_id)}
                      onChange={(e) =>
                        setGroupMembers((prev) => (e.target.checked ? [...prev, m.user_id] : prev.filter((x) => x !== m.user_id)))
                      }
                      className="h-4 w-4 accent-[var(--primary)]"
                    />
                    <span className="flex-1">{m.name ?? m.mobile ?? m.user_id}</span>
                    <span className="text-xs text-muted-foreground">{t(`new.role.${m.role}`)}</span>
                  </label>
                ))}
              </div>
              <Button
                className="w-full"
                disabled={!groupTitle.trim() || createMutation.isPending}
                onClick={() => createMutation.mutate({ kind: "group", payload: "" })}
              >
                {t("new.createGroup")}
              </Button>
            </div>
          ) : (
            <p className="py-3 text-center text-sm text-muted-foreground">{t("new.groupStaffOnly")}</p>
          ))}

        {newMode === "course" && (
          <div className="max-h-64 space-y-1 overflow-y-auto">
            <p className="px-1 pb-1 text-xs text-muted-foreground">{t("new.courseHint")}</p>
            {(coursesQuery.data?.courses ?? []).map((c) => (
              <button
                key={c.id}
                type="button"
                disabled={createMutation.isPending}
                onClick={() => createMutation.mutate({ kind: "course", payload: c.id })}
                className="block w-full rounded-lg px-2 py-2 text-start text-sm hover:bg-background"
              >
                {c.title}
              </button>
            ))}
            {(groupsQuery.data?.groups ?? []).map((g) => (
              <button
                key={g.id}
                type="button"
                disabled={createMutation.isPending}
                onClick={() => createMutation.mutate({ kind: "academic-group", payload: g.id })}
                className="block w-full rounded-lg px-2 py-2 text-start text-sm hover:bg-background"
              >
                {t("new.academicGroup")}: {g.name}
              </button>
            ))}
          </div>
        )}

        {createMutation.isError && (
          <p className="mt-2 text-sm text-red-600" role="alert">
            {(createMutation.error as unknown as ApiError).code === "STUDENT_CHAT_DISABLED"
              ? t("new.studentChatDisabled")
              : t("new.failed")}
          </p>
        )}
      </Modal>

      <ActiveCallWindow />
      <IncomingCallPrompt />
    </div>
  );
}
