"use client";
import { createContext, useContext } from "react";
import type { AuthUser } from "@/src/features/auth";
import type { TenantMembership } from "@/src/entities/tenant";

export type ShellData = {
  user: AuthUser;
  memberships: TenantMembership[];
  current: TenantMembership | null;
  role: string | null;
  isManager: boolean; // owner | manager | independent
  isStaff: boolean; // manager roles + teacher + assistant
  isStudent: boolean;
};

export const ShellContext = createContext<ShellData | null>(null);

export function useShell(): ShellData {
  const ctx = useContext(ShellContext);
  if (!ctx) throw new Error("useShell must be used inside <AppShell>");
  return ctx;
}

export const MANAGER_ROLES = ["owner", "manager", "independent"];
export const STAFF_ROLES = ["owner", "manager", "independent", "teacher", "assistant"];
