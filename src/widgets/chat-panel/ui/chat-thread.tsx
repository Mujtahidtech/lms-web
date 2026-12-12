"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import {
  Ban,
  Check,
  CheckCheck,
  Flag,
  Lock,
  LockOpen,
  MoreVertical,
  Phone,
  Reply,
  Trash2,
  Users,
  Video,
} from "lucide-react";
import { Button, Modal, Skeleton } from "@/src/shared/ui";
import {
  deleteChatMessage,
  fetchMessageReads,
  fetchMessages,
  lockConversation,
  markConversationRead,
  muteParticipant,
  reportChatMessage,
  sendChatMessage,
  sendTypingPing,
  unlockConversation,
  unmuteParticipant,
  type ChatMessage,
  type Conversation,
} from "@/src/entities/conversation";
import { POLLING_INTERVAL_MS, subscribeConversation, useRealtimeStatus } from "@/src/shared/realtime";
import { useSessionStore } from "@/src/shared/lib/store";
import { MessageComposer, type ComposerPayload } from "@/src/features/send-message";

type Props = {
  conversation: Conversation;
  names: Record<string, string>;
  canModerate: boolean;
  onStartCall: (type: "audio" | "video") => void;
  compact?: boolean;
};

export function ChatThread({ conversation, names, canModerate, onStartCall, compact }: Props) {
  const t = useTranslations("chat");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const myId = useSessionStore((s) => s.user?.id ?? "");
  const realtimeStatus = useRealtimeStatus();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [oldestCursor, setOldestCursor] = useState<string | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [typingUsers, setTypingUsers] = useState<Record<string, number>>({});
  const [peerReadUpTo, setPeerReadUpTo] = useState<string | null>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [reportFor, setReportFor] = useState<ChatMessage | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [readsFor, setReadsFor] = useState<{ message: ChatMessage; reads: { user_id: string; read_at: string | null }[] } | null>(null);
  const [showParticipants, setShowParticipants] = useState(false);
  const [mutedIds, setMutedIds] = useState<Record<string, boolean>>({});
  const [locked, setLocked] = useState(conversation.is_locked);
  const [sendError, setSendError] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const stickToBottomRef = useRef(true);

  const isLockedForMe = locked && !canModerate;
  const myMuted = Boolean(conversation.muted_until && new Date(conversation.muted_until) > new Date());

  const messagesQuery = useQuery({
    queryKey: ["chat", "messages", conversation.id],
    queryFn: () => fetchMessages(conversation.id),
    retry: false,
    refetchInterval: realtimeStatus === "connected" ? false : POLLING_INTERVAL_MS,
  });

  // Merge fetched pages into local state (dedupe by ULID, keep ULID order).
  useEffect(() => {
    if (!messagesQuery.data) return;
    setMessages((prev) => {
      const byId = new Map(prev.map((m) => [m.id, m]));
      for (const m of messagesQuery.data.messages) byId.set(m.id, m);
      return [...byId.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
    });
    setOldestCursor((cur) => cur ?? messagesQuery.data.prevCursor);
  }, [messagesQuery.data]);

  // Reset when switching conversations.
  useEffect(() => {
    setMessages([]);
    setOldestCursor(null);
    setReplyTo(null);
    setPeerReadUpTo(null);
    setLocked(conversation.is_locked);
    stickToBottomRef.current = true;
  }, [conversation.id, conversation.is_locked]);

  // Mark read: on open and whenever the newest message changes.
  const newestId = messages.length ? messages[messages.length - 1].id : null;
  useEffect(() => {
    if (!newestId) return;
    markConversationRead(conversation.id, newestId)
      .then(() => void queryClient.invalidateQueries({ queryKey: ["chat", "conversations"] }))
      .catch(() => {});
  }, [conversation.id, newestId, queryClient]);

  // Realtime subscription (Echo/Reverb) — no-op when realtime is disabled.
  useEffect(() => {
    const unsubscribe = subscribeConversation(conversation.id, {
      onMessage: (raw) => {
        const m = raw as ChatMessage;
        setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
      },
      onRead: (payload) => {
        if (payload.user_id !== myId) setPeerReadUpTo(payload.last_read_message_id);
      },
      onTyping: (payload) => {
        if (payload.user_id === myId) return;
        setTypingUsers((prev) => ({ ...prev, [payload.user_id]: Date.now() }));
      },
    });
    return unsubscribe;
  }, [conversation.id, myId]);

  // Expire typing indicators.
  useEffect(() => {
    const iv = setInterval(() => {
      const now = Date.now();
      setTypingUsers((prev) => {
        const next = Object.fromEntries(Object.entries(prev).filter(([, ts]) => now - ts < 3500));
        return Object.keys(next).length === Object.keys(prev).length ? prev : next;
      });
    }, 1000);
    return () => clearInterval(iv);
  }, []);

  // Initial "seen" state for direct chats: did the peer read my last message?
  const myLastMessage = useMemo(
    () => [...messages].reverse().find((m) => m.sender_id === myId && !m.is_deleted) ?? null,
    [messages, myId]
  );
  useEffect(() => {
    if (!myLastMessage || conversation.type !== "direct") return;
    fetchMessageReads(myLastMessage.id)
      .then((res) => {
        if (res.reads.some((r) => r.user_id !== myId)) setPeerReadUpTo(myLastMessage.id);
      })
      .catch(() => {});
  }, [myLastMessage, conversation.type, myId]);

  // Auto-scroll when stuck to bottom.
  useEffect(() => {
    const el = scrollRef.current;
    if (el && stickToBottomRef.current) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  const loadOlder = useCallback(async () => {
    if (!oldestCursor || loadingOlder) return;
    setLoadingOlder(true);
    const el = scrollRef.current;
    const prevHeight = el?.scrollHeight ?? 0;
    try {
      const page = await fetchMessages(conversation.id, { before: oldestCursor });
      if (page.messages.length) {
        setMessages((prev) => {
          const byId = new Map(prev.map((m) => [m.id, m]));
          for (const m of page.messages) byId.set(m.id, m);
          return [...byId.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
        });
        setOldestCursor(page.prevCursor);
        requestAnimationFrame(() => {
          if (el) el.scrollTop = el.scrollHeight - prevHeight;
        });
      } else {
        setOldestCursor(null);
      }
    } catch {
      /* keep cursor; user can retry */
    } finally {
      setLoadingOlder(false);
    }
  }, [conversation.id, oldestCursor, loadingOlder]);

  const sendMutation = useMutation({
    mutationFn: (payload: ComposerPayload & { tempId: string }) =>
      sendChatMessage(conversation.id, {
        type: payload.type,
        body: payload.body,
        attachment_url: payload.attachment_url,
        reply_to_id: replyTo?.id ?? null,
      }),
    onSuccess: (res, payload) => {
      // The realtime echo of our own message can arrive before this
      // response: drop that copy so the message is not shown twice.
      setMessages((prev) =>
        prev.filter((m) => m.id !== res.message.id).map((m) => (m.id === payload.tempId ? res.message : m))
      );
      setReplyTo(null);
      void queryClient.invalidateQueries({ queryKey: ["chat", "conversations"] });
    },
    onError: (e: { code?: string }, payload) => {
      setMessages((prev) => prev.filter((m) => m.id !== payload.tempId));
      setSendError(
        e.code === "MUTED" ? t("composer.muted") : e.code === "CONVERSATION_LOCKED" ? t("composer.locked") : t("thread.sendFailed")
      );
    },
  });

  const handleSend = async (payload: ComposerPayload) => {
    setSendError(null);
    const tempId = `temp-${Date.now()}`;
    const optimistic: ChatMessage = {
      id: tempId,
      conversation_id: conversation.id,
      sender_id: myId,
      type: payload.type ?? "text",
      body: payload.body ?? null,
      attachment_url: payload.attachment_url ?? null,
      reply_to_id: replyTo?.id ?? null,
      is_deleted: false,
      deleted_label: null,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);
    stickToBottomRef.current = true;
    await sendMutation.mutateAsync({ ...payload, tempId }).catch(() => {});
  };

  const typingPing = useCallback(() => {
    sendTypingPing(conversation.id).catch(() => {});
  }, [conversation.id]);

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteChatMessage(id),
    onSuccess: (res) => setMessages((prev) => prev.map((m) => (m.id === res.message.id ? res.message : m))),
  });

  const reportMutation = useMutation({
    mutationFn: () => reportChatMessage(reportFor!.id, reportReason.trim()),
    onSuccess: () => {
      setReportFor(null);
      setReportReason("");
    },
  });

  const lockMutation = useMutation({
    mutationFn: () => (locked ? unlockConversation(conversation.id) : lockConversation(conversation.id)),
    onSuccess: (res) => setLocked(res.is_locked),
  });

  const muteMutation = useMutation({
    mutationFn: (userId: string) =>
      mutedIds[userId] ? unmuteParticipant(conversation.id, userId) : muteParticipant(conversation.id, userId, 60),
    onSuccess: (_res, userId) => setMutedIds((prev) => ({ ...prev, [userId]: !prev[userId] })),
  });

  const openReads = async (m: ChatMessage) => {
    try {
      const res = await fetchMessageReads(m.id);
      setReadsFor({ message: m, reads: res.reads });
    } catch {
      setReadsFor({ message: m, reads: [] });
    }
  };

  const timeFmt = useMemo(
    () => new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", { hour: "numeric", minute: "2-digit" }),
    [locale]
  );
  const typingNames = Object.keys(typingUsers).map((id) => names[id] ?? t("thread.someone"));
  const otherParticipants = conversation.participants.filter((id) => id !== myId);

  const title =
    conversation.title ??
    (conversation.type === "direct"
      ? (names[otherParticipants[0]] ?? t("thread.directFallback"))
      : t("thread.groupFallback"));

  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      {/* Header */}
      <div className="flex items-center gap-2 border-b border-border bg-surface px-3 py-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{title}</p>
          <p className="truncate text-xs text-muted-foreground">
            {typingNames.length > 0
              ? `${typingNames.join("، ")} ${t("thread.typing")}`
              : conversation.type === "direct"
                ? t("thread.direct")
                : `${conversation.participants.length} ${t("thread.members")}`}
            {locked && <span className="ms-2 inline-flex items-center gap-1"><Lock className="h-3 w-3" />{t("thread.lockedBadge")}</span>}
          </p>
        </div>
        {conversation.type === "direct" && (
          <>
            <button type="button" onClick={() => onStartCall("audio")} aria-label={t("thread.audioCall")} className="flex h-9 w-9 items-center justify-center rounded-full text-primary transition hover:bg-background">
              <Phone className="h-5 w-5" />
            </button>
            <button type="button" onClick={() => onStartCall("video")} aria-label={t("thread.videoCall")} className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--accent-live)] transition hover:bg-background">
              <Video className="h-5 w-5" />
            </button>
          </>
        )}
        {conversation.type !== "direct" && otherParticipants.length > 0 && (
          <button type="button" onClick={() => onStartCall("video")} aria-label={t("thread.groupCall")} className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--accent-live)] transition hover:bg-background">
            <Video className="h-5 w-5" />
          </button>
        )}
        <button type="button" onClick={() => setShowParticipants((v) => !v)} aria-label={t("thread.participants")} aria-expanded={showParticipants} className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition hover:bg-background">
          <Users className="h-5 w-5" />
        </button>
        {canModerate && (
          <button
            type="button"
            onClick={() => lockMutation.mutate()}
            aria-label={locked ? t("thread.unlock") : t("thread.lock")}
            className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition hover:bg-background"
          >
            {locked ? <LockOpen className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
          </button>
        )}
      </div>

      {showParticipants && (
        <div className="max-h-44 overflow-y-auto border-b border-border bg-surface px-3 py-2">
          <p className="mb-1 text-xs font-semibold text-muted-foreground">{t("thread.participants")}</p>
          <ul className="space-y-1">
            {conversation.participants.map((uid) => (
              <li key={uid} className="flex items-center justify-between gap-2 text-sm">
                <span className="min-w-0 truncate">
                  {names[uid] ?? uid}
                  {uid === myId && <span className="ms-1 text-xs text-muted-foreground">({t("thread.you")})</span>}
                  {mutedIds[uid] && <span className="ms-1 text-xs text-[var(--accent-live)]">({t("thread.mutedBadge")})</span>}
                </span>
                {canModerate && uid !== myId && (
                  <button
                    type="button"
                    onClick={() => muteMutation.mutate(uid)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border px-2 py-0.5 text-xs hover:bg-background"
                  >
                    <Ban className="h-3 w-3" /> {mutedIds[uid] ? t("thread.unmute") : t("thread.mute")}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Messages */}
      <div
        ref={scrollRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          stickToBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
          if (el.scrollTop < 60) void loadOlder();
        }}
        className="min-h-0 flex-1 space-y-1.5 overflow-y-auto px-3 py-3"
      >
        {loadingOlder && <p className="py-1 text-center text-xs text-muted-foreground">{t("thread.loadingOlder")}</p>}
        {messagesQuery.isLoading && messages.length === 0 && (
          <div className="space-y-2" aria-label={t("thread.loading")}>
            <Skeleton className="h-10 w-2/3" />
            <Skeleton className="ms-auto h-10 w-1/2" />
            <Skeleton className="h-10 w-3/5" />
          </div>
        )}
        {messagesQuery.isError && messages.length === 0 && (
          <div className="py-10 text-center">
            <p className="text-sm text-muted-foreground">{t("thread.loadFailed")}</p>
            <Button variant="outline" className="mt-3" onClick={() => void messagesQuery.refetch()}>{t("thread.retry")}</Button>
          </div>
        )}
        {!messagesQuery.isLoading && messages.length === 0 && !messagesQuery.isError && (
          <p className="py-10 text-center text-sm text-muted-foreground">{t("thread.empty")}</p>
        )}
        {messages.map((m) => {
          const mine = m.sender_id === myId;
          const replied = m.reply_to_id ? messages.find((x) => x.id === m.reply_to_id) : null;
          const seenByPeer =
            mine && conversation.type === "direct" && peerReadUpTo !== null && m.id <= peerReadUpTo && !m.id.startsWith("temp-");
          return (
            <div key={m.id} className={`group flex ${mine ? "justify-start flex-row-reverse" : "justify-start"}`}>
              <div className={`relative max-w-[80%] rounded-2xl px-3 py-2 text-sm shadow-sm ${mine ? "bg-primary text-primary-foreground rounded-ss-md" : "bg-surface rounded-se-md"}`}>
                {!mine && conversation.type !== "direct" && (
                  <p className="mb-0.5 text-xs font-semibold text-primary">{names[m.sender_id] ?? ""}</p>
                )}
                {replied && !m.is_deleted && (
                  <div className={`mb-1 rounded-lg px-2 py-1 text-xs ${mine ? "bg-white/15" : "bg-background"}`}>
                    <span className="font-semibold">{names[replied.sender_id] ?? ""}: </span>
                    <span className="opacity-80">{replied.is_deleted ? t("message.deleted") : (replied.body ?? t("message.attachment"))}</span>
                  </div>
                )}
                {m.is_deleted ? (
                  <p className="italic opacity-70">{m.deleted_label ?? t("message.deleted")}</p>
                ) : (
                  <>
                    {m.attachment_url && m.type === "image" && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={m.attachment_url} alt={t("message.imageAlt")} className="mb-1 max-h-56 w-auto rounded-lg object-cover" loading="lazy" />
                    )}
                    {m.attachment_url && m.type === "voice" && (
                      <audio controls src={m.attachment_url} className="mb-1 max-w-full" />
                    )}
                    {m.attachment_url && m.type !== "image" && m.type !== "voice" && (
                      <a href={m.attachment_url} target="_blank" rel="noreferrer" className="mb-1 block truncate underline underline-offset-2" dir="ltr">
                        {m.attachment_url}
                      </a>
                    )}
                    {m.body && <p className="whitespace-pre-wrap break-words">{m.body}</p>}
                  </>
                )}
                <span className={`mt-0.5 flex items-center gap-1 text-[10px] ${mine ? "text-primary-foreground/70" : "text-muted-foreground"}`}>
                  {m.created_at ? timeFmt.format(new Date(m.created_at)) : ""}
                  {mine &&
                    (seenByPeer ? (
                      <CheckCheck className="h-3.5 w-3.5 text-[var(--accent-teal)]" aria-label={t("message.seen")} />
                    ) : (
                      <Check className="h-3.5 w-3.5" aria-label={t("message.sent")} />
                    ))}
                </span>
                {!m.is_deleted && (
                  <button
                    type="button"
                    aria-label={t("message.actions")}
                    onClick={() => setMenuFor(menuFor === m.id ? null : m.id)}
                    className={`absolute -top-1 ${mine ? "-start-7" : "-end-7"} hidden h-6 w-6 items-center justify-center rounded-full bg-surface text-muted-foreground shadow group-hover:flex`}
                  >
                    <MoreVertical className="h-3.5 w-3.5" />
                  </button>
                )}
                {menuFor === m.id && (
                  <div className={`absolute top-5 z-20 w-44 rounded-xl border border-border bg-surface p-1 text-foreground shadow-xl ${mine ? "start-0" : "end-0"}`} role="menu">
                    <button type="button" className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-start text-xs hover:bg-background" onClick={() => { setReplyTo(m); setMenuFor(null); }}>
                      <Reply className="h-3.5 w-3.5" /> {t("message.reply")}
                    </button>
                    <button type="button" className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-start text-xs hover:bg-background" onClick={() => { void openReads(m); setMenuFor(null); }}>
                      <CheckCheck className="h-3.5 w-3.5" /> {t("message.whoRead")}
                    </button>
                    <button type="button" className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-start text-xs hover:bg-background" onClick={() => { setReportFor(m); setMenuFor(null); }}>
                      <Flag className="h-3.5 w-3.5" /> {t("message.report")}
                    </button>
                    {(mine || canModerate) && (
                      <button type="button" className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-start text-xs text-red-600 hover:bg-background" onClick={() => { deleteMutation.mutate(m.id); setMenuFor(null); }}>
                        <Trash2 className="h-3.5 w-3.5" /> {t("message.delete")}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {sendError && (
        <p className="px-3 pb-1 text-xs text-red-600" role="alert">{sendError}</p>
      )}

      <MessageComposer
        locked={isLockedForMe}
        muted={myMuted}
        replyTo={replyTo}
        onCancelReply={() => setReplyTo(null)}
        onTyping={typingPing}
        onSend={handleSend}
      />

      <Modal open={!!reportFor} onClose={() => setReportFor(null)} title={t("report.title")}>
        <label className="block text-sm">
          <span className="mb-1 block font-medium">{t("report.reason")}</span>
          <textarea
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
            rows={3}
            maxLength={500}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
            placeholder={t("report.placeholder")}
          />
        </label>
        <div className="mt-4 flex gap-2">
          <Button className="flex-1" disabled={!reportReason.trim() || reportMutation.isPending} onClick={() => reportMutation.mutate()}>
            {t("report.submit")}
          </Button>
          <Button variant="outline" className="flex-1" onClick={() => setReportFor(null)}>{t("report.cancel")}</Button>
        </div>
      </Modal>

      <Modal open={!!readsFor} onClose={() => setReadsFor(null)} title={t("message.whoRead")}>
        {readsFor && readsFor.reads.length === 0 && <p className="text-sm text-muted-foreground">{t("message.noReads")}</p>}
        <ul className="space-y-1.5">
          {readsFor?.reads.map((r) => (
            <li key={r.user_id} className="flex items-center justify-between text-sm">
              <span>{names[r.user_id] ?? r.user_id}</span>
              <span className="text-xs text-muted-foreground">{r.read_at ? timeFmt.format(new Date(r.read_at)) : ""}</span>
            </li>
          ))}
        </ul>
      </Modal>
    </div>
  );
}
