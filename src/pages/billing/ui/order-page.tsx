"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ArrowRight, CheckCircle2, CreditCard, ExternalLink, RefreshCw, Wallet, XCircle } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Skeleton } from "@/src/shared/ui";
import type { ApiError } from "@/src/shared/api";
import { useSessionStore } from "@/src/shared/lib/store";
import { useShell } from "@/src/widgets/app-shell";
import { fetchCourses } from "@/src/entities/course";
import {
  checkoutOrder, fetchMyPayments, fetchPlans, fetchTenantPayments, formatCents, returnFromPayment,
  type CheckoutSession, type Order,
} from "@/src/entities/payment";
import { Money, OrderStatusBadge, PayeeText, PurposeText, useFmtDate } from "./billing-bits";

/**
 * Order page: summary + checkout + live status.
 * Checkout (POST /billing/orders/{id}/checkout) only OPENS a payment session
 * on the gateway — fulfilment happens exclusively when the gateway's signed
 * webhook lands. The "refresh status" action calls POST /orders/{id}/return,
 * which reports the current status and activates nothing by itself.
 */
export function OrderPage() {
  const t = useTranslations("billing");
  const tc = useTranslations("common");
  const params = useParams<{ orderId: string }>();
  const orderId = params?.orderId ?? "";
  const { isManager, current } = useShell();
  const tenantId = useSessionStore((s) => s.tenantId);
  const qc = useQueryClient();
  const fmt = useFmtDate(true);
  const [freshOrder, setFreshOrder] = useState<Order | null>(null);
  const [session, setSession] = useState<CheckoutSession | null>(null);
  const [method, setMethod] = useState<"card" | "wallet">("card");
  const [actionError, setActionError] = useState<string | null>(null);

  const mineQ = useQuery({
    queryKey: ["billing", "my-payments"],
    queryFn: fetchMyPayments,
    retry: false,
    refetchInterval: (query) => {
      const o = freshOrder ?? query.state.data?.orders.find((x) => x.id === orderId);
      return o?.status === "pending" ? 15000 : false;
    },
  });
  const tenantQ = useQuery({
    queryKey: ["billing", "tenant-payments", tenantId],
    queryFn: fetchTenantPayments,
    retry: false,
    enabled: isManager && !!mineQ.data && !mineQ.data.orders.some((o) => o.id === orderId),
  });
  const plansQ = useQuery({ queryKey: ["billing", "plans"], queryFn: fetchPlans, retry: false });
  const catalogQ = useQuery({
    queryKey: ["academics", "courses", tenantId],
    queryFn: fetchCourses,
    retry: false,
  });

  const listedOrder = useMemo(
    () => mineQ.data?.orders.find((o) => o.id === orderId) ?? tenantQ.data?.orders.find((o) => o.id === orderId) ?? null,
    [mineQ.data, tenantQ.data, orderId]
  );
  const order = freshOrder ?? listedOrder;
  const invoice = mineQ.data?.invoices.find((i) => i.order_id === orderId);

  const invalidateMoney = () => {
    qc.invalidateQueries({ queryKey: ["billing", "my-payments"] });
    qc.invalidateQueries({ queryKey: ["billing", "subscription"] });
    qc.invalidateQueries({ queryKey: ["billing", "tenant-payments"] });
    qc.invalidateQueries({ queryKey: ["academics", "my-courses"] });
  };

  const checkoutMut = useMutation({
    mutationFn: () => checkoutOrder(orderId, method),
    onSuccess: (res) => {
      setActionError(null);
      setFreshOrder(res.order);
      setSession(res.checkout);
      invalidateMoney();
    },
    onError: (e) => {
      const err = e as unknown as ApiError;
      setActionError(err?.code === "ORDER_NOT_PENDING" ? t("errors.ORDER_NOT_PENDING") : err?.message || tc("connectionError"));
    },
  });

  const refreshMut = useMutation({
    mutationFn: () => returnFromPayment(orderId),
    onSuccess: (res) => {
      setActionError(null);
      setFreshOrder(res.order);
      invalidateMoney();
    },
    onError: (e) => setActionError((e as unknown as ApiError)?.message || tc("connectionError")),
  });

  if (mineQ.isLoading) return <Skeleton className="h-80 rounded-2xl" />;
  if (mineQ.isError) {
    return (
      <div className="space-y-4">
        <BackLink />
        <Card><CardContent className="space-y-3 py-6 text-center">
          <p className="text-sm text-muted-foreground">{tc("connectionError")}</p>
          <Button variant="outline" onClick={() => mineQ.refetch()}>{tc("tryAgain")}</Button>
        </CardContent></Card>
      </div>
    );
  }
  if (!order) {
    return (
      <div className="space-y-4">
        <BackLink />
        <Card><CardContent className="py-6 text-center text-sm text-muted-foreground">{t("orderNotFound")}</CardContent></Card>
      </div>
    );
  }

  const itemName =
    order.purpose === "platform_subscription"
      ? plansQ.data?.plans.find((p) => p.id === order.plan_id)?.name
      : catalogQ.data?.courses.find((c) => c.id === order.course_id)?.title;
  const tenantName = order.tenant_id && current?.id === order.tenant_id ? current.name : null;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <BackLink />
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">{t("orderTitle")}</h1>
        <span className="ms-auto"><OrderStatusBadge status={order.status} /></span>
      </div>

      <Card>
        <CardHeader><CardTitle>{t("orderSummary")}</CardTitle></CardHeader>
        <CardContent>
          <dl className="divide-y divide-border text-sm">
            <div className="flex justify-between gap-3 py-2.5">
              <dt className="text-muted-foreground">{t("colItem")}</dt>
              <dd className="font-semibold">{itemName ?? <PurposeText order={order} />}</dd>
            </div>
            {itemName && (
              <div className="flex justify-between gap-3 py-2.5">
                <dt className="text-muted-foreground">{t("colType")}</dt>
                <dd><PurposeText order={order} /></dd>
              </div>
            )}
            <div className="flex justify-between gap-3 py-2.5">
              <dt className="text-muted-foreground">{t("payeeLabel")}</dt>
              <dd><PayeeText order={order} tenantName={tenantName} /></dd>
            </div>
            <div className="flex justify-between gap-3 py-2.5">
              <dt className="text-muted-foreground">{t("colDate")}</dt>
              <dd>{fmt(order.created_at)}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3 py-2.5">
              <dt className="text-muted-foreground">{t("totalLabel")}</dt>
              <dd className="text-xl"><Money cents={order.amount_cents} currency={order.currency} /></dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      {order.status === "paid" && (
        <Card className="border-accent-teal">
          <CardContent className="space-y-3 py-5">
            <p className="flex items-center gap-2 font-bold text-accent-teal">
              <CheckCircle2 className="h-5 w-5" aria-hidden /> {t("paidTitle")}
            </p>
            <p className="text-sm text-muted-foreground">{t("paidHint")}</p>
            <div className="flex flex-wrap gap-2">
              {order.purpose === "course_enrollment" && order.course_id && (
                <Link href={`/app/courses/${order.course_id}/learn`}><Button>{t("openCourse")}</Button></Link>
              )}
              {order.purpose === "platform_subscription" && (
                <Link href="/app/billing"><Button>{t("viewSubscription")}</Button></Link>
              )}
              {invoice && (
                <Link href={`/app/billing/invoices/${invoice.id}`}><Button variant="outline">{t("viewInvoice")}</Button></Link>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {order.status === "failed" && (
        <Card className="border-accent-live">
          <CardContent className="space-y-3 py-5">
            <p className="flex items-center gap-2 font-bold text-accent-live">
              <XCircle className="h-5 w-5" aria-hidden /> {t("failedTitle")}
            </p>
            <p className="text-sm text-muted-foreground">{t("failedHint")}</p>
            <Link href="/app/billing"><Button variant="outline">{t("backToBilling")}</Button></Link>
          </CardContent>
        </Card>
      )}

      {order.status === "pending" && (
        <Card>
          <CardHeader><CardTitle>{t("checkoutTitle")}</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">{t("methodLabel")}</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {(
                  [
                    { key: "card", icon: CreditCard },
                    { key: "wallet", icon: Wallet },
                  ] as const
                ).map(({ key, icon: Icon }) => (
                  <label
                    key={key}
                    className={`flex min-h-12 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm font-semibold ${
                      method === key ? "border-primary bg-primary/5" : "border-border"
                    }`}
                  >
                    <input type="radio" name="pay-method" value={key} checked={method === key} onChange={() => setMethod(key)} className="accent-primary" />
                    <Icon className="h-4 w-4 text-primary" aria-hidden /> {t(`method.${key}`)}
                  </label>
                ))}
              </div>
            </fieldset>

            {actionError && <p className="text-sm text-accent-live" role="alert">{actionError}</p>}

            {!session ? (
              <Button className="w-full" disabled={checkoutMut.isPending} onClick={() => { setActionError(null); checkoutMut.mutate(); }}>
                {checkoutMut.isPending ? t("processing") : t("payNow", { amount: `${formatCents(order.amount_cents)} ${t("currency")}` })}
              </Button>
            ) : (
              <div className="space-y-3 rounded-lg border border-border bg-background p-4">
                <p className="text-sm font-semibold">{t("sessionOpened")}</p>
                {session.instructions && <p className="text-sm text-muted-foreground">{session.instructions}</p>}
                {session.redirect_url ? (
                  <a href={session.redirect_url} target="_blank" rel="noreferrer" className="block">
                    <Button className="w-full">
                      <ExternalLink className="h-4 w-4" aria-hidden /> {t("goToGateway")}
                    </Button>
                  </a>
                ) : (
                  <p className="text-sm text-muted-foreground">{t("manualGatewayNote")}</p>
                )}
                <p className="text-xs text-muted-foreground">{t("activationNote")}</p>
              </div>
            )}

            <div className="flex items-center gap-2 border-t border-border pt-3">
              <p className="text-xs text-muted-foreground">{t("waitingConfirmation")}</p>
              <Button size="sm" variant="outline" className="ms-auto" disabled={refreshMut.isPending} onClick={() => refreshMut.mutate()}>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden /> {refreshMut.isPending ? t("processing") : t("refreshStatus")}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function BackLink() {
  const t = useTranslations("billing");
  return (
    <Link href="/app/billing" className="inline-flex items-center gap-1 text-sm font-semibold text-primary">
      <ArrowRight className="h-4 w-4 ltr:rotate-180" aria-hidden /> {t("backToBilling")}
    </Link>
  );
}
