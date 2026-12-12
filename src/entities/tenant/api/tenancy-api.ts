import { apiDelete, apiGet, apiPost, apiPut } from "@/src/shared/api";

/** Tenant payload as returned by GET /tenancy/my-tenants (tenantPayload + role). */
export type TenantMembership = {
  id: string;
  type: "center" | "solo" | string;
  status: "pending_verification" | "active" | "rejected" | "suspended" | string;
  name: string;
  address: string | null;
  logo: string | null;
  subdomain: string | null;
  role: string | null;
  demo?: Record<string, number>;
};

export type TenantMember = {
  id: string;
  tenant_id: string;
  user_id: string;
  name: string | null;
  mobile: string | null;
  role: string;
};

export type TenantSettings = {
  id: string;
  tenant_id: string;
  primary_color: string | null;
  secondary_color: string | null;
  allow_student_calls: boolean;
  student_device_limit: number;
  settings: Record<string, unknown> | null;
};

export const fetchMyTenants = () =>
  apiGet<{ memberships: TenantMembership[] }>("/tenancy/my-tenants");

export const switchTenant = (tenantId: string) =>
  apiPost<{ tenant: TenantMembership; current_tenant_id: string }>("/tenancy/switch", { tenant_id: tenantId });

export const fetchMembers = () => apiGet<{ members: TenantMember[] }>("/tenancy/members");

export const inviteMember = (body: { mobile?: string; email?: string; role: string }) =>
  apiPost<{ invitation: { id: string; token: string; role: string; status: string; expires_at: string | null } }>(
    "/tenancy/members/invite",
    body
  );

export const acceptInvitation = (token: string) =>
  apiPost<{ member: { id: string; tenant_id: string; user_id: string; role: string } }>("/tenancy/invitations/accept", { token });

/** One-time login details returned when an account is created or reset. */
export type IssuedCredentials = { login: string; mobile: string; email: string | null; password: string };

export const addStudentMember = (body: { name: string; mobile: string; email?: string }) =>
  apiPost<{
    member: { id: string; tenant_id: string; user_id: string; role: string; name: string; mobile: string };
    /** null when the mobile already had an account (it keeps its own password). */
    credentials: IssuedCredentials | null;
    existing_account: boolean;
  }>("/tenancy/members/students", body);

/** Issue a new one-time password for a student (old sessions are signed out). */
export const resetStudentCredentials = (userId: string) =>
  apiPost<{ credentials: IssuedCredentials }>(`/tenancy/members/students/${userId}/reset-credentials`);

export const fetchTenantSettings = () => apiGet<{ settings: TenantSettings | null }>("/tenancy/settings");

export const updateTenantSettings = (body: Partial<Pick<TenantSettings, "primary_color" | "secondary_color" | "allow_student_calls" | "student_device_limit">>) =>
  apiPut<{ settings: TenantSettings }>("/tenancy/settings", body);

export { apiDelete };
