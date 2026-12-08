import { apiGet, apiPost } from "@/src/shared/api";

/**
 * Billing API — mirrors the backend payloads in
 * app/Modules/Billing/Http/Controllers/Concerns/BillingPayloads.php exactly.
 * Routes live under /billing. Two contexts exist on the backend:
 *  - Auth-only (no tenant header needed): plans, course-orders, checkout,
 *    order return, my-payments, invoice show. Course orders derive their
 *    tenant from the course, so a linked guardian (not a tenant member)
 *    can pay for a child.
 *  - Tenant-scoped (X-Tenant-Id): current subscription, subscription orders,
 *    cash payments, tenant payments, payouts + payout report.
 * ALL money is integer cents — display is always cents ÷ 100.
 * Fulfilment happens ONLY via the signed gateway webhook (or manual cash):
 * checkout creates a pending payment session, and POST /orders/{id}/return
 * merely reports the current status (activated_by_return is always false).
 */

export type PlanLimits = {
  max_students?: number | null;
  max_teachers?: number | null;
  live_hours?: number | null;
  grace_days?: number | null;
};

export type Plan = {
  id: string;
  name: string;
  description: string | null;
  price_cents: number;
  yearly_price_cents: number;
  limits: PlanLimits | null;
  is_active: boolean;
};

export type SubscriptionStatus = "active" | "trialing" | "past_due" | "cancelled" | "expired" | string;

export type Subscription = {
  id: string;
  tenant_id: string;
  plan_id: string;
  status: SubscriptionStatus;
  starts_at: string | null;
  ends_at: string | null;
  trial_ends_at: string | null;
  gateway: string | null;
  gateway_ref: string | null;
};

export type OrderPurpose = "platform_subscription" | "course_enrollment" | string;
export type OrderStatus = "pending" | "paid" | "failed" | string;

export type Order = {
  id: string;
  tenant_id: string | null;
  payer_user_id: string;
  /** Who receives the money: the platform itself, or the course's tenant. */
  payee_type: "platform" | "tenant" | string;
  payee_id: string | null;
  purpose: OrderPurpose;
  plan_id: string | null;
  billing_period: "monthly" | "yearly" | string | null;
  course_id: string | null;
  student_user_id: string | null;
  amount_cents: number;
  currency: string;
  status: OrderStatus;
  recorded_by_user_id: string | null;
  created_at: string | null;
};

export type Payment = {
  id: string;
  tenant_id: string | null;
  order_id: string;
  method: "card" | "wallet" | "cash" | string;
  gateway: string | null;
  gateway_ref: string | null;
  status: "pending" | "paid" | "failed" | string;
  amount_cents: number;
  paid_at: string | null;
  recorded_by_user_id: string | null;
};

export type InvoiceLine = { description: string; amount_cents: number };

export type InvoiceData = {
  purpose?: string;
  currency?: string;
  payer_user_id?: string;
  payee_type?: string;
  payee_id?: string | null;
  lines?: InvoiceLine[];
};

export type Invoice = {
  id: string;
  number: string;
  order_id: string;
  tenant_id: string | null;
  total_cents: number;
  issued_at: string | null;
  /** Backend PDF generation is deferred — null until the backend issues one. */
  pdf_path: string | null;
  data: InvoiceData | null;
};

export type Payout = {
  id: string;
  tenant_id: string;
  amount_cents: number;
  status: string;
  period_start: string | null;
  period_end: string | null;
};

export type PayoutReport = {
  tenant_id: string;
  from: string | null;
  to: string | null;
  /** Real money the tenant collected (paid payments) in the period. */
  collected_cents: number;
  by_method: { method: string; total_cents: number; count: number }[];
};

export type CheckoutSession = {
  /** Null on the internal/manual gateway — there is no hosted payment page. */
  redirect_url: string | null;
  gateway_ref: string;
  status: string;
  instructions: string | null;
};

export type MyPayments = { orders: Order[]; payments: Payment[]; invoices: Invoice[] };

/** Display helper: cents is the single source of truth — always ÷100 for display. */
export function formatCents(cents: number): string {
  return (cents / 100).toLocaleString("en-US", { maximumFractionDigits: 2 });
}

// --- Plans & platform subscription (tenant context for subscription) ---------
export const fetchPlans = () => apiGet<{ plans: Plan[] }>("/billing/plans");
export const fetchSubscription = () =>
  apiGet<{ subscription: Subscription | null }>("/billing/subscription");
export const createSubscriptionOrder = (planId: string, period: "monthly" | "yearly") =>
  apiPost<{ order: Order }>("/billing/subscription/orders", { plan_id: planId, period });

// --- Course orders & checkout (auth context; tenant derived from the course) --
export const createCourseOrder = (courseId: string, studentUserId?: string) =>
  apiPost<{ order: Order }>("/billing/course-orders", {
    course_id: courseId,
    ...(studentUserId ? { student_user_id: studentUserId } : {}),
  });
export const checkoutOrder = (orderId: string, method: "card" | "wallet") =>
  apiPost<{ order: Order; checkout: CheckoutSession }>(`/billing/orders/${orderId}/checkout`, { method });
/** Reports the order's current status after returning from a gateway.
 *  Activates NOTHING by itself — fulfilment is webhook-only. */
export const returnFromPayment = (orderId: string) =>
  apiPost<{ order: Order; activated_by_return: boolean }>(`/billing/orders/${orderId}/return`);

// --- Personal history & invoices ----------------------------------------------
export const fetchMyPayments = () => apiGet<MyPayments>("/billing/my-payments");
export const fetchInvoice = (invoiceId: string) =>
  apiGet<{ invoice: Invoice; order: Order | null }>(`/billing/invoices/${invoiceId}`);

// --- Tenant money (tenant context, billing.manage on the backend) -------------
export const recordCashPayment = (body: { course_id: string; student_user_id: string; amount_cents?: number }) =>
  apiPost<{ order: Order; payment: Payment | null }>("/billing/cash-payments", body);
export const fetchTenantPayments = () =>
  apiGet<{ orders: Order[]; payments: Payment[] }>("/billing/tenant-payments");
export const fetchPayouts = () => apiGet<{ payouts: Payout[] }>("/billing/payouts");
export const fetchPayoutReport = (from?: string, to?: string) => {
  const qs = new URLSearchParams();
  if (from) qs.set("from", from);
  if (to) qs.set("to", to);
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return apiGet<{ report: PayoutReport }>(`/billing/payouts/report${suffix}`);
};
