import { apiDelete, apiGet, apiPost, apiWithMeta } from "@/src/shared/api";

/**
 * Communication contracts — matched line-by-line with the backend
 * (Communication module: ConversationController + ModerationController +
 * Message::payload()). Read-only reference; no backend file was executed.
 */

export type ConversationType = "direct" | "group" | "course";

export type ChatMessage = {
  id: string;
  conversation_id: string;
  sender_id: string;
  type: "text" | "image" | "file" | "voice" | "system" | "deleted" | string;
  body: string | null;
  attachment_url: string | null;
  reply_to_id: string | null;
  is_deleted: boolean;
  deleted_label: string | null;
  created_at: string | null;
};

export type Conversation = {
  id: string;
  type: ConversationType | string;
  title: string | null;
  course_id: string | null;
  group_id: string | null;
  created_by: string | null;
  is_locked: boolean;
  participants: string[];
  my_role: string | null;
  muted_until: string | null;
  unread_count: number;
  last_message: ChatMessage | null;
};

export type MessageReport = {
  id: string;
  message_id: string;
  reporter_id: string;
  reason: string;
  status: "pending" | "actioned" | "dismissed" | string;
  created_at: string | null;
};

export type MessagesPage = { messages: ChatMessage[]; nextCursor: string | null; prevCursor: string | null };

export const fetchConversations = () =>
  apiGet<{ conversations: Conversation[] }>("/communication/conversations");

export const fetchConversation = (id: string) =>
  apiGet<{ conversation: Conversation }>(`/communication/conversations/${id}`);

export const createDirectConversation = (userId: string) =>
  apiPost<{ conversation: Conversation }>("/communication/conversations/direct", { user_id: userId });

export const createGroupConversation = (body: {
  title: string;
  participant_ids?: string[];
  course_id?: string | null;
  group_id?: string | null;
}) => apiPost<{ conversation: Conversation }>("/communication/conversations/group", body);

export const ensureCourseConversation = (courseId: string) =>
  apiPost<{ conversation: Conversation }>(`/communication/conversations/course/${courseId}/ensure`);

export const ensureGroupConversation = (groupId: string) =>
  apiPost<{ conversation: Conversation }>(`/communication/conversations/group-academic/${groupId}/ensure`);

/** Cursor pagination over ULID ids: pass `before` for older, `after` for newer. */
export async function fetchMessages(
  conversationId: string,
  opts: { before?: string; after?: string; limit?: number } = {}
): Promise<MessagesPage> {
  const params = new URLSearchParams();
  if (opts.before) params.set("before", opts.before);
  if (opts.after) params.set("after", opts.after);
  params.set("limit", String(opts.limit ?? 50));
  const { data, meta } = await apiWithMeta<{ messages: ChatMessage[] }>(
    `/communication/conversations/${conversationId}/messages?${params.toString()}`
  );
  return {
    messages: data.messages,
    nextCursor: (meta.next_cursor as string | null) ?? null,
    prevCursor: (meta.prev_cursor as string | null) ?? null,
  };
}

export const sendChatMessage = (
  conversationId: string,
  body: { type?: string; body?: string; attachment_url?: string; reply_to_id?: string | null }
) => apiPost<{ message: ChatMessage }>(`/communication/conversations/${conversationId}/messages`, body);

export const markConversationRead = (conversationId: string, messageId?: string) =>
  apiPost<{ read_up_to: string | null; marked?: number }>(`/communication/conversations/${conversationId}/read`, {
    message_id: messageId,
  });

export const fetchMessageReads = (messageId: string) =>
  apiGet<{ reads: { user_id: string; read_at: string | null }[] }>(`/communication/messages/${messageId}/reads`);

export const sendTypingPing = (conversationId: string) =>
  apiPost<{ typing: boolean }>(`/communication/conversations/${conversationId}/typing`);

export const reportChatMessage = (messageId: string, reason: string) =>
  apiPost<{ report: MessageReport }>(`/communication/messages/${messageId}/report`, { reason });

// Moderation (FR-COM-08) — moderators/staff only on the backend.
export const muteParticipant = (conversationId: string, userId: string, minutes = 60) =>
  apiPost<{ participant_id: string; muted_until: string | null }>(
    `/communication/conversations/${conversationId}/participants/${userId}/mute`,
    { minutes }
  );

export const unmuteParticipant = (conversationId: string, userId: string) =>
  apiPost<{ participant_id: string; muted_until: string | null }>(
    `/communication/conversations/${conversationId}/participants/${userId}/unmute`
  );

export const lockConversation = (conversationId: string) =>
  apiPost<{ conversation_id: string; is_locked: boolean }>(`/communication/conversations/${conversationId}/lock`);

export const unlockConversation = (conversationId: string) =>
  apiPost<{ conversation_id: string; is_locked: boolean }>(`/communication/conversations/${conversationId}/unlock`);

export const deleteChatMessage = (messageId: string) =>
  apiDelete<{ message: ChatMessage }>(`/communication/messages/${messageId}`);

export const fetchMessageReports = () => apiGet<{ reports: MessageReport[] }>("/communication/reports");

export const resolveMessageReport = (reportId: string, body: { status: "actioned" | "dismissed"; delete_message?: boolean }) =>
  apiPost<{ report: MessageReport }>(`/communication/reports/${reportId}/resolve`, body);
