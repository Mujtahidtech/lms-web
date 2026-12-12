"use client";
import { useSyncExternalStore } from "react";
import { useSessionStore } from "./store";

/**
 * True once the persisted session (localStorage) has been read on the client.
 *
 * zustand v5 renders the *initial* state (token = null) during SSR and the
 * hydration render, and only then switches to the persisted one. Any
 * `if (!token) redirect("/login")` that runs before this flag is true logs a
 * signed-in user out on every page refresh — always gate auth redirects on it.
 */
export function useSessionHydrated(): boolean {
  return useSyncExternalStore(
    (onChange) => useSessionStore.persist.onFinishHydration(onChange),
    () => useSessionStore.persist.hasHydrated(),
    () => false
  );
}
