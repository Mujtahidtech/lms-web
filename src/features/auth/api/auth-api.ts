import { apiGet, apiPost } from "@/src/shared/api";

export type AuthUser = {
  id: string;
  name: string;
  mobile: string;
  email: string | null;
  governorate: string | null;
  mobile_verified_at: string | null;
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

export const fetchMe = () => apiGet<{ user: AuthUser; memberships: Membership[] }>("/identity/me");

export const logoutUser = () => apiPost("/identity/logout");
