import { apiGet, apiPost, apiPut, apiWithMeta } from "@/src/shared/api";

/**
 * Notifications API — mirrors app/Modules/Notifications
 * (NotificationController + NotificationService) exactly.
 *
 *  - The list is cursor-paginated: `next_cursor` lives in the envelope meta.
 *  - Payload shape per item: {id, type, title, body, data, read_at,
 *    created_at} where `type` is the service type (exam_result, live_reminder,
 *    …) and `data` is the type-specific payload (e.g. live types carry
 *    session_id + tenant_id).
 *  - Preferences are a matrix: channels × ('*' + every type). A missing row
 *    means the default (enabled) and comes back with is_default = true.
 *  - Guardian alert settings (FR-GRD-03) ride along with preferences and are
 *    written through PUT /notifications/guardian-alert-settings.
 *  - Realtime: the same notification is broadcast on the private channel
 *    `App.Models.User.{id}` with broadcast type `notification.{type}`.
 */

export const NOTIFICATION_TYPES = [
  "tenant_activated",
  "tenant_rejected",
  "tenant_follow_up",
  "tenant_suspended",
  "exam_result",
  "low_score",
  "live_reminder",
  "live_absence",
  "enrollment_expiring",
  "subscription_expiring",
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number] | string;

export const NOTIFICATION_CHANNELS = ["in_app", "email", "sms", "push"] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

export type SmlNotification = {
  id: string;
  type: NotificationType;
  title: string | null;
  body: string | null;
  data: Record<string, unknown>;
  read_at: string | null;
  created_at: string | null;
};

export type NotificationPreference = {
  channel: NotificationChannel | string;
  /** '*' means "all types" for the channel. */
  type: string;
  enabled: boolean;
  is_default: boolean;
};

export type GuardianAlertSetting = {
  student_user_id: string | null;
  low_score_threshold: number;
};

export const fetchNotificationsPage = (cursor?: string | null, perPage = 20) => {
  const qs = new URLSearchParams({ per_page: String(perPage) });
  if (cursor) qs.set("cursor", cursor);
  return apiWithMeta<{ notifications: SmlNotification[] }>(`/notifications?${qs.toString()}`);
};

export const fetchUnreadNotificationCount = () =>
  apiGet<{ unread_count: number }>("/notifications/unread-count");

export const markNotificationRead = (id: string) =>
  apiPost<{ notification: SmlNotification }>(`/notifications/${id}/read`);

export const markAllNotificationsRead = () =>
  apiPost<{ unread_count: number }>("/notifications/read-all");

export const fetchNotificationPreferences = () =>
  apiGet<{ preferences: NotificationPreference[]; guardian_alert_settings: GuardianAlertSetting[] }>(
    "/notifications/preferences"
  );

export const updateNotificationPreferences = (preferences: { channel: string; type: string; enabled: boolean }[]) =>
  apiPut<{ preferences: NotificationPreference[]; guardian_alert_settings: GuardianAlertSetting[] }>(
    "/notifications/preferences",
    { preferences }
  );

/** FR-GRD-03: per-student threshold, or the guardian's default when student_user_id is null. */
export const updateGuardianAlertSettings = (body: { student_user_id?: string | null; low_score_threshold: number }) =>
  apiPut<{ guardian_alert_setting: GuardianAlertSetting }>("/notifications/guardian-alert-settings", body);

/**
 * Deep link for a notification, derived ONLY from its real type + data
 * payload (the same mapping phase 6 used for live reminders). Returns null
 * when the payload carries nothing linkable.
 */
export function notificationHref(n: Pick<SmlNotification, "type" | "data">): string | null {
  const sessionId = typeof n.data?.session_id === "string" ? n.data.session_id : null;
  switch (n.type) {
    case "live_reminder":
    case "live_absence":
      return sessionId ? `/app/live/${sessionId}` : "/app/live";
    case "exam_result":
    case "low_score":
      return "/app/exams";
    case "enrollment_expiring":
      return "/app/courses";
    case "subscription_expiring":
      return "/app/billing";
    case "tenant_activated":
    case "tenant_rejected":
    case "tenant_follow_up":
    case "tenant_suspended":
      return "/app";
    default:
      return null;
  }
}
