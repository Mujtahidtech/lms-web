"use client";
import Echo from "laravel-echo";
import Pusher from "pusher-js";
import { create } from "zustand";
import { useSessionStore } from "../lib/store";

/**
 * Realtime layer (phase 6): Laravel Echo over Reverb (pusher protocol).
 *
 * Config comes from NEXT_PUBLIC_REVERB_* env vars. When the app key is empty
 * (or the socket server is unreachable) the layer reports `disabled` /
 * `unavailable` and callers fall back to REST polling — realtime is an
 * enhancement, never a hard dependency, and the UI says so honestly.
 *
 * Channel auth: Echo's authorizer POSTs to `{apiOrigin}/broadcasting/auth`
 * with the Sanctum bearer token (Laravel registers that endpoint when the
 * channels file is wired in bootstrap/app.php).
 */

export type RealtimeStatus = "disabled" | "connecting" | "connected" | "reconnecting" | "unavailable";

type RealtimeState = { status: RealtimeStatus; setStatus: (s: RealtimeStatus) => void };

export const useRealtimeStore = create<RealtimeState>()((set) => ({
  status: "connecting",
  setStatus: (status) => set({ status }),
}));

export function isRealtimeConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_REVERB_APP_KEY);
}

function apiOrigin(): string {
  const base = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1").replace(/\/$/, "");
  return base.replace(/\/api\/v\d+$/, "");
}

let echoInstance: Echo<"reverb"> | null = null;
let listenersBound = false;

export function getEcho(): Echo<"reverb"> | null {
  if (typeof window === "undefined") return null;
  if (!isRealtimeConfigured()) {
    useRealtimeStore.getState().setStatus("disabled");
    return null;
  }
  if (echoInstance) return echoInstance;

  const key = process.env.NEXT_PUBLIC_REVERB_APP_KEY as string;
  const host = process.env.NEXT_PUBLIC_REVERB_HOST ?? "localhost";
  const port = Number(process.env.NEXT_PUBLIC_REVERB_PORT ?? 8080);
  const scheme = process.env.NEXT_PUBLIC_REVERB_SCHEME ?? "http";

  useRealtimeStore.getState().setStatus("connecting");

  echoInstance = new Echo<"reverb">({
    broadcaster: "reverb",
    key,
    wsHost: host,
    wsPort: port,
    wssPort: port,
    forceTLS: scheme === "https",
    enabledTransports: ["ws", "wss"],
    // Pusher-js class is required by laravel-echo at runtime for the reverb broadcaster.
    Pusher: Pusher as never,
    authorizer: (channel: { name: string }) => ({
      authorize: (socketId: string, callback: (error: Error | null, data: { auth: string } | null) => void) => {
        const { token } = useSessionStore.getState();
        fetch(`${apiOrigin()}/broadcasting/auth`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ socket_id: socketId, channel_name: channel.name }),
        })
          .then(async (res) => {
            if (!res.ok) throw new Error(`Broadcast auth failed: ${res.status}`);
            callback(null, (await res.json()) as { auth: string });
          })
          .catch((err: Error) => callback(err, null));
      },
    }),
  });

  if (!listenersBound) {
    listenersBound = true;
    const pusher = (echoInstance.connector as { pusher?: Pusher }).pusher;
    const conn = pusher?.connection;
    if (conn) {
      conn.bind("connected", () => useRealtimeStore.getState().setStatus("connected"));
      conn.bind("connecting", () => {
        const s = useRealtimeStore.getState().status;
        useRealtimeStore.getState().setStatus(s === "connected" ? "reconnecting" : "connecting");
      });
      conn.bind("unavailable", () => useRealtimeStore.getState().setStatus("unavailable"));
      conn.bind("disconnected", () => {
        if (useRealtimeStore.getState().status !== "disabled") useRealtimeStore.getState().setStatus("reconnecting");
      });
      conn.bind("failed", () => useRealtimeStore.getState().setStatus("unavailable"));
    }
  }

  return echoInstance;
}

/** Subscribe to a private conversation channel. Returns an unsubscribe fn. */
export function subscribeConversation(
  conversationId: string,
  handlers: {
    onMessage?: (message: unknown) => void;
    onRead?: (payload: { user_id: string; last_read_message_id: string | null }) => void;
    onTyping?: (payload: { user_id: string }) => void;
  }
): () => void {
  const echo = getEcho();
  if (!echo) return () => {};
  const channel = echo.private(`conversation.${conversationId}`);
  if (handlers.onMessage) channel.listen(".message.sent", handlers.onMessage);
  if (handlers.onRead) channel.listen(".message.read", handlers.onRead);
  if (handlers.onTyping) channel.listen(".user.typing", handlers.onTyping);
  return () => {
    try {
      echo.leave(`conversation.${conversationId}`);
    } catch {
      /* already gone */
    }
  };
}

/**
 * Subscribe to the user's own notification channel (phase 7).
 *
 * The backend broadcasts every SmlNotification on the private channel
 * `App.Models.User.{id}` with broadcast type `notification.{type}`
 * (SmlNotification::broadcastType). Echo's `.notification()` helper listens
 * for Laravel's BroadcastNotificationCreated event on that channel. The
 * handler is intentionally payload-agnostic: callers just refetch the list
 * and the unread count, which keeps this correct whatever the payload holds.
 * Returns an unsubscribe function; a no-op when realtime is not configured.
 */
export function subscribeUserNotifications(userId: string, onNotification: () => void): () => void {
  const echo = getEcho();
  if (!echo) return () => {};
  const channel = echo.private(`App.Models.User.${userId}`);
  channel.notification(() => onNotification());
  return () => {
    try {
      echo.leave(`App.Models.User.${userId}`);
    } catch {
      /* already gone */
    }
  };
}

/**
 * Call signalling on the user's own channel: `.call.incoming` when someone
 * rings you, `.call.updated` when the other side accepts / rejects / ends.
 * Only stops these listeners on cleanup — the channel itself is shared with
 * the notification subscription and must stay joined.
 */
export function subscribeUserCalls(
  userId: string,
  handlers: {
    onIncoming: (payload: { call: unknown; from_name: string | null }) => void;
    onUpdated: (payload: { call: unknown }) => void;
  }
): () => void {
  const echo = getEcho();
  if (!echo) return () => {};
  const channel = echo.private(`App.Models.User.${userId}`);
  channel.listen(".call.incoming", handlers.onIncoming);
  channel.listen(".call.updated", handlers.onUpdated);
  return () => {
    try {
      channel.stopListening(".call.incoming", handlers.onIncoming);
      channel.stopListening(".call.updated", handlers.onUpdated);
    } catch {
      /* already gone */
    }
  };
}

/** Polling cadence used when realtime is not live (phase 6 fallback). */
export const POLLING_INTERVAL_MS = 15_000;

export function useRealtimeStatus(): RealtimeStatus {
  return useRealtimeStore((s) => s.status);
}
