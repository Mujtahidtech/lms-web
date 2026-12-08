"use client";
import { create } from "zustand";
import type { LiveCall } from "@/src/entities/live-session";

/**
 * Active call window state (phase 6). The caller flow fills this from the
 * POST /live/calls response (the backend returns the caller's LiveKit token
 * immediately). Accept/reject/end are wired to the real endpoints.
 *
 * Backend gap (documented in the phase report): the backend exposes NO
 * endpoint to list ringing calls and broadcasts NO call event, so a callee
 * cannot discover an incoming call id from the API today — the incoming-call
 * UI below is fully wired to accept/reject but can only appear once the
 * backend offers discovery (GET /live/calls/incoming or a broadcast event).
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
