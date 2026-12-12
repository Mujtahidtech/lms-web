import { apiGet, apiPost, apiPut } from "@/src/shared/api";

/**
 * Live contracts — matched line-by-line with the backend Live module
 * (LiveSessionController + CallController payloads). Read-only reference.
 * NOTE: join is `POST /live/sessions/{id}/join` (not "join-token") and the
 * backend returns { token, room, url, session } — the URL is the LiveKit
 * server URL configured on the backend.
 */

export type LiveSessionStatus = "scheduled" | "live" | "ended" | "cancelled" | string;

export type LiveSession = {
  id: string;
  tenant_id: string;
  course_id: string | null;
  group_id: string | null;
  teacher_user_id: string;
  title: string;
  scheduled_at: string;
  duration_minutes: number;
  ends_at: string;
  join_opens_at: string;
  room_name: string;
  status: LiveSessionStatus;
  recording_url: string | null;
};

export type JoinResult = { token: string; room: string; url: string; session: LiveSession };

export type LiveCallStatus = "ringing" | "ongoing" | "ended" | "rejected" | "missed" | string;

export type LiveCall = {
  id: string;
  caller_id: string;
  callee_id: string | null;
  conversation_id: string | null;
  type: "audio" | "video" | string;
  status: LiveCallStatus;
  room_name: string;
  started_at: string | null;
  ended_at: string | null;
};

export type CallJoinResult = { call: LiveCall; token: string; room: string; url: string };

export type AttendanceRow = {
  user_id: string;
  joined_at: string;
  left_at: string | null;
  duration_seconds: number | null;
};

export const fetchLiveSessions = () => apiGet<{ sessions: LiveSession[] }>("/live/sessions");

export const createLiveSession = (body: {
  title: string;
  course_id?: string | null;
  group_id?: string | null;
  scheduled_at: string;
  duration_minutes?: number;
}) => apiPost<{ session: LiveSession }>("/live/sessions", body);

export const updateLiveSession = (
  id: string,
  body: { title?: string; scheduled_at?: string; duration_minutes?: number }
) => apiPut<{ session: LiveSession }>(`/live/sessions/${id}`, body);

export const cancelLiveSession = (id: string) =>
  apiPost<{ session: LiveSession }>(`/live/sessions/${id}/cancel`);

export const joinLiveSession = (id: string) => apiPost<JoinResult>(`/live/sessions/${id}/join`);

export const fetchSessionAttendance = (id: string) =>
  apiGet<{ attendance: AttendanceRow[] }>(`/live/sessions/${id}/attendance`);

// Calls (FR-COM-04). Creating a call returns the caller's LiveKit token at once.
export const startCall = (body: { callee_id?: string; conversation_id?: string; type?: "audio" | "video" }) =>
  apiPost<CallJoinResult>("/live/calls", body);

export const acceptCall = (id: string) => apiPost<CallJoinResult>(`/live/calls/${id}/accept`);

export const rejectCall = (id: string) => apiPost<{ call: LiveCall }>(`/live/calls/${id}/reject`);

export const endCall = (id: string) => apiPost<{ call: LiveCall }>(`/live/calls/${id}/end`);

/** Calls ringing for me right now (discovery after a reload or a missed realtime event). */
export const fetchIncomingCalls = () =>
  apiGet<{ calls: (LiveCall & { caller_name: string | null })[] }>("/live/calls/incoming");

/** Live reminders as delivered by the notification centre (type=live_reminder,
 *  data.session_id) — the full notification centre UI is phase 7; here we only
 *  surface live reminders with a direct link into the room. */
export type LiveReminderNotification = {
  id: string;
  type: string;
  title: string | null;
  body: string | null;
  data: { session_id?: string; tenant_id?: string; reminder_type?: string };
  read_at: string | null;
  created_at: string | null;
};

export const fetchLiveReminders = () =>
  apiGet<{ notifications: LiveReminderNotification[] }>("/notifications?per_page=50");
