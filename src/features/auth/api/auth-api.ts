import { apiGet, apiPost, apiPut } from "@/src/shared/api";
import type { PlatformRole, SessionUser } from "@/src/shared/lib/store";

export type AuthUser = {
  id: string;
  name: string;
  mobile: string;
  email: string | null;
  governorate: string | null;
  mobile_verified_at: string | null;
  /** Platform-level role (no tenant): only platform staff have one. */
  platform_role?: PlatformRole | null;
};

export type Membership = {
  tenant_id: string;
  tenant_name: string | null;
  tenant_type: string | null;
  tenant_status: string | null;
  role: string;
};

export type AuthResponse = { user: AuthUser; token?: string; debug_otp?: string };

export const registerUser = (body: {
  name: string; mobile: string; email?: string; password: string;
  governorate?: string; device_name?: string;
}) => apiPost<AuthResponse>("/identity/register", { device_name: "web", ...body });

export const verifyOtp = (body: { mobile: string; code: string }) =>
  apiPost<AuthResponse>("/identity/verify-otp", { ...body, purpose: "register", device_name: "web" });

export const loginUser = (body: { login: string; password: string }) =>
  apiPost<AuthResponse>("/identity/login", { ...body, device_name: "web" });

export const forgotPassword = (body: { mobile: string }) =>
  apiPost<{ otp_sent: boolean; debug_otp?: string }>("/identity/forgot-password", body);

export const resetPassword = (body: { mobile: string; code: string; password: string }) =>
  apiPost<{ password_reset: boolean }>("/identity/reset-password", body);

export const createTenant = (body: { type: "center" | "solo"; name: string; address?: string }) =>
  apiPost<{ tenant: { id: string; name: string; type: string; status: string } }>("/tenancy/tenants", body);

/** Maps the API user onto what the session store keeps. */
export const toSessionUser = (u: AuthUser): SessionUser => ({
  id: u.id, name: u.name, mobile: u.mobile, email: u.email, platformRole: u.platform_role ?? null,
});

export const fetchMe = () => apiGet<{ user: AuthUser; memberships: Membership[] }>("/identity/me");

export const logoutUser = () => apiPost("/identity/logout");

export const changePassword = (body: { current_password: string; password: string; password_confirmation: string }) =>
  apiPut<{ password_changed: boolean }>("/identity/password", body);
