"use client";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchIncomingCalls, type LiveCall } from "@/src/entities/live-session";
import { POLLING_INTERVAL_MS, subscribeUserCalls, useRealtimeStatus } from "@/src/shared/realtime";
import { useCallStore } from "../model/call-store";
import { ActiveCallWindow, IncomingCallPrompt } from "./call-window";

const FINISHED = ["rejected", "missed", "ended"];

/**
 * App-wide call layer: rings on every page (not only inside the chat), keeps
 * the caller's window in sync with the callee's answer, and rediscovers a
 * ringing call after a reload or while realtime is down.
 */
export function CallLayer({ userId, tenantId }: { userId: string; tenantId: string | null }) {
  const setIncoming = useCallStore((s) => s.setIncoming);
  const realtime = useRealtimeStatus();

  // Realtime path.
  useEffect(() => {
    if (!userId) return;
    return subscribeUserCalls(userId, {
      onIncoming: ({ call, from_name }) => {
        const c = call as LiveCall;
        const { active } = useCallStore.getState();
        if (active || c.caller_id === userId) return; // already in a call / my own ring
        setIncoming({ call: c, peerName: from_name ?? "" });
      },
      onUpdated: ({ call }) => {
        const c = call as LiveCall;
        const { incoming, active, setActive, clear } = useCallStore.getState();
        if (incoming?.call.id === c.id && c.status !== "ringing") setIncoming(null);
        if (active?.call.id === c.id) {
          if (FINISHED.includes(c.status)) clear();
          else setActive({ ...active, call: { ...active.call, status: c.status } });
        }
      },
    });
  }, [userId, setIncoming]);

  // Discovery path: on load, and polled while realtime is not connected.
  const discovery = useQuery({
    queryKey: ["live", "calls", "incoming", tenantId],
    queryFn: fetchIncomingCalls,
    enabled: !!tenantId,
    retry: false,
    refetchInterval: realtime === "connected" ? false : POLLING_INTERVAL_MS,
  });
  useEffect(() => {
    const ringing = discovery.data?.calls?.[0];
    const { active, incoming } = useCallStore.getState();
    if (ringing && !active && !incoming) setIncoming({ call: ringing, peerName: ringing.caller_name ?? "" });
  }, [discovery.data, setIncoming]);

  return (
    <>
      <ActiveCallWindow />
      <IncomingCallPrompt />
    </>
  );
}
