import { apiGet, apiPatch, apiPost, apiWithMeta } from "@/src/shared/api";

/**
 * Platform admin API — mirrors app/Modules/Platform exactly.
 *
 * Access model (PlatformGuard): spatie roles WITHOUT a tenant team —
 * `platform_admin` may write, `platform_support` is read-only. IMPORTANT
 * backend fact: GET /identity/me does NOT expose these roles, so the UI
 * cannot know them upfront; it probes GET /platform/dashboard (staff-read)
 * and treats 403 FORBIDDEN as "not platform staff". The backend stays the
 * real guard on every endpoint; a support write attempt comes back 403
 * "Platform support is read-only." and the UI surfaces that honestly.
 *
 * There are NO platform plan CRUD endpoints: plans are read from
 * GET /billing/plans (any signed-in user) and assigned per tenant via
 * change-plan / extend-trial below.
 */

export type PlatformOwner = {
  user_id: string;
  name: string | null;
  mobile: string | null;
  role: string;
};

/** Verification queue/detail tenant payload (VerificationController). */
export type VerificationTenant = {
  id: string;
  type: "center" | "solo" | string;
  status: string;
  name: string;
  address: string | null;
  subdomain: string | null;
  owners: PlatformOwner[];
  members_count: number;
  created_at: string | null;
};

export type VerificationReview = {
  id: string;
  reviewer_id: string;
  decision: "activate" | "reject" | "follow_up" | string;
  notes: string | null;
  call_notes: string | null;
  reason: string | null;
  plan_id: string | null;
  trial_days: number | null;
  created_at: string | null;
};

export type VerificationDetail = {
  verification: VerificationTenant & {
    /** Demo seed preview activity + members joined during preview. */
    preview_activity: {
      demo: { courses: number; students: number; exams: number };
      members_count: number;
    };
    reviews: VerificationReview[];
  };
};

/** Tenant administration payload (PlatformTenantController). */
export type PlatformTenant = {
  id: string;
  type: "center" | "solo" | string;
  status: string;
  name: string;
  address: string | null;
  subdomain: string | null;
  members_count: number;
  students_count: number;
  subscription: {
    id: string;
    plan_id: string;
    status: string;
    starts_at: string | null;
    ends_at: string | null;
    trial_ends_at: string | null;
  } | null;
  created_at: string | null;
};

export type LeadStatus = "new" | "contacted" | "converted" | "closed";
export const LEAD_STATUSES: LeadStatus[] = ["new", "contacted", "converted", "closed"];

export type PlatformLead = {
  id: string;
  name: string;
  mobile: string;
  email: string | null;
  type: string | null;
  message: string | null;
  status: LeadStatus | string;
  source: string | null;
  created_at: string | null;
};

export type PlatformDashboardPlan = {
  plan_id: string;
  name: string;
  is_active: boolean;
  subscriptions_count: number;
  limits: Record<string, number | null> | null;
  usage: {
    students: number;
    max_students: number | null;
    live_hours_used: number;
    live_hours_limit: number | null;
  };
};

export type PlatformDashboard = {
  dashboard: {
    tenants: {
      total: number;
      active: number;
      pending_verification: number;
      suspended: number;
      rejected: number;
    };
    active_students: number;
    monthly_revenue_cents: number;
    monthly_revenue_currency: string;
    live_hours: number;
    live_seconds: number;
    plans: PlatformDashboardPlan[];
  };
};

type ListMeta = { total?: number; current_page?: number; last_page?: number };

const listQuery = (params: Record<string, string | number | undefined>) => {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") qs.set(k, String(v));
  }
  const s = qs.toString();
  return s ? `?${s}` : "";
};

export const fetchPlatformDashboard = () => apiGet<PlatformDashboard>("/platform/dashboard");

export const fetchVerifications = (params: { type?: string; search?: string; page?: number; per_page?: number } = {}) =>
  apiWithMeta<{ verifications: VerificationTenant[] }>(`/platform/verifications${listQuery(params)}`) as Promise<{
    data: { verifications: VerificationTenant[] };
    meta: ListMeta;
  }>;

export const fetchVerification = (tenantId: string) =>
  apiGet<VerificationDetail>(`/platform/verifications/${tenantId}`);

export type VerificationDecisionBody = {
  decision: "activate" | "reject" | "follow_up";
  reason?: string;
  notes?: string;
  call_notes?: string;
  plan_id?: string;
  trial_days?: number;
};

export const decideVerification = (tenantId: string, body: VerificationDecisionBody) =>
  apiPost<{ review: VerificationReview & { tenant_id: string }; tenant: VerificationTenant }>(
    `/platform/verifications/${tenantId}/decision`,
    body
  );

export const fetchPlatformTenants = (params: { status?: string; type?: string; search?: string; page?: number; per_page?: number } = {}) =>
  apiWithMeta<{ tenants: PlatformTenant[] }>(`/platform/tenants${listQuery(params)}`) as Promise<{
    data: { tenants: PlatformTenant[] };
    meta: ListMeta;
  }>;

export const suspendPlatformTenant = (tenantId: string) =>
  apiPost<{ tenant: PlatformTenant }>(`/platform/tenants/${tenantId}/suspend`);

export const reactivatePlatformTenant = (tenantId: string) =>
  apiPost<{ tenant: PlatformTenant }>(`/platform/tenants/${tenantId}/reactivate`);

export const changePlatformTenantPlan = (tenantId: string, planId: string) =>
  apiPost<{ tenant: PlatformTenant; subscription_id: string }>(`/platform/tenants/${tenantId}/change-plan`, {
    plan_id: planId,
  });

export const extendPlatformTenantTrial = (tenantId: string, days: number, planId?: string) =>
  apiPost<{ tenant: PlatformTenant; subscription_id: string }>(`/platform/tenants/${tenantId}/extend-trial`, {
    days,
    ...(planId ? { plan_id: planId } : {}),
  });

export const fetchPlatformLeads = (params: { status?: string; page?: number; per_page?: number } = {}) =>
  apiWithMeta<{ leads: PlatformLead[] }>(`/platform/leads${listQuery(params)}`) as Promise<{
    data: { leads: PlatformLead[] };
    meta: ListMeta;
  }>;

export const updatePlatformLeadStatus = (leadId: string, status: LeadStatus) =>
  apiPatch<{ lead: PlatformLead }>(`/platform/leads/${leadId}/status`, { status });

export type PlatformTenantMember = {
  user_id: string;
  name: string | null;
  mobile: string | null;
  email: string | null;
  role: string;
  joined_at: string | null;
};

export type PlatformSubscriptionRow = {
  id: string;
  plan_id: string;
  plan_name: string | null;
  status: string;
  starts_at: string | null;
  ends_at: string | null;
  trial_ends_at: string | null;
  gateway: string | null;
};

export const fetchPlatformTenant = (tenantId: string) =>
  apiGet<{ tenant: PlatformTenant; members: PlatformTenantMember[]; subscriptions: PlatformSubscriptionRow[] }>(
    `/platform/tenants/${tenantId}`
  );

export type CreatePlatformTenantBody = {
  type: "center" | "solo";
  name: string;
  address?: string;
  subdomain?: string;
  owner_name: string;
  owner_mobile: string;
  owner_email?: string;
  plan_id?: string;
  trial_days?: number;
};

export const createPlatformTenant = (body: CreatePlatformTenantBody) =>
  apiPost<{
    tenant: PlatformTenant;
    owner: { id: string; name: string; mobile: string; email: string | null };
    /** null when the owner already had an account. */
    credentials: { login: string; mobile: string; email: string | null; password: string } | null;
  }>("/platform/tenants", body);
