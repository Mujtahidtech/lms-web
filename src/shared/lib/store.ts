import { create } from "zustand";
import { persist } from "zustand/middleware";

export type PlatformRole = "platform_admin" | "platform_support";

export type SessionUser = {
  id: string;
  name: string;
  mobile: string;
  email: string | null;
  /** Set only for platform staff — decides the admin vs. app home. */
  platformRole?: PlatformRole | null;
};

type SessionState = {
  token: string | null;
  tenantId: string | null;
  user: SessionUser | null;
  locale: "ar" | "en";
  setToken: (t: string | null) => void;
  setTenantId: (t: string | null) => void;
  setUser: (u: SessionUser | null) => void;
  setLocale: (l: "ar" | "en") => void;
  clear: () => void;
};

export const useSessionStore = create<SessionState>()(
  persist(
    (set) => ({
      token: null,
      tenantId: null,
      user: null,
      locale: "ar",
      setToken: (token) => set({ token }),
      setTenantId: (tenantId) => set({ tenantId }),
      setUser: (user) => set({ user }),
      setLocale: (locale) => set({ locale }),
      clear: () => set({ token: null, tenantId: null, user: null }),
    }),
    { name: "sml-session" }
  )
);
