"use client";
import { create } from "zustand";
import type { LiveCall } from "@/src/entities/live-session";

/**
 * Call state. The caller fills `active` from the POST /live/calls response
 * (LiveKit token included). `incoming` is filled by CallLayer from the
 * `.call.incoming` broadcast or GET /live/calls/incoming.
 */
export type ActiveCallState = {
  call: LiveCall;
  token: string;
  url: string;
  room: string;
  peerName: string;
} | null;

export type IncomingCallState = { call: LiveCall; peerName: string } | null;

type CallStore = {
  active: ActiveCallState;
  incoming: IncomingCallState;
  setActive: (a: ActiveCallState) => void;
  clear: () => void;
  setIncoming: (i: IncomingCallState) => void;
};

export const useCallStore = create<CallStore>()((set) => ({
  active: null,
  incoming: null,
  setActive: (active) => set({ active }),
  clear: () => set({ active: null }),
  setIncoming: (incoming) => set({ incoming }),
}));
