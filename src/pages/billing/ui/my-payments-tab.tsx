"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Button, Card, CardContent } from "@/src/shared/ui";
import { DataTable, type DataColumn } from "@/src/widgets/data-table";
import { fetchMyPayments, fetchPlans, type Invoice, type Order, type Payment } from "@/src/entities/payment";
import { Money, OrderStatusBadge, PaymentStatusBadge, PurposeText, useFmtDate } from "./billing-bits";

/** Personal money history (GET /billing/my-payments): my orders, my payments,
 *  and my invoices — for a guardian this also covers orders for linked children. */
export function MyPaymentsTab() {
  const t = useTranslations("billing");
  const tc = useTranslations("common");
  const fmt = useFmtDate(true);

  const q = useQuery({ queryKey: ["billing", "my-payments"], queryFn: fetchMyPayments, retry: false });
  const plansQ = useQuery({ queryKey: ["billing", "plans"], queryFn: fetchPlans, retry: false });
  const planName = (id: string | null) => (id ? plansQ.data?.plans.find((p) => p.id === id)?.name : undefined);

  const orders = q.data?.orders ?? [];
  const payments = q.data?.payments ?? [];
  const invoices = q.data?.invoices ?? [];

  const orderCols: DataColumn<Order>[] = [
    {
      key: "item", header: t("colItem"), searchValue: (o) => `${o.purpose} ${planName(o.plan_id) ?? ""}`,
      render: (o) => (
        <span>
          <span className="font-semibold">{o.purpose === "platform_subscription" ? planName(o.plan_id) ?? <PurposeText order={o} /> : <PurposeText order={o} />}</span>
          <span className="block text-xs font-normal text-muted-foreground">{fmt(o.created_at)}</span>
        </span>
      ),
    },
    { key: "amount", header: t("colAmount"), render: (o) => <Money cents={o.amount_cents} currency={o.currency} />, sortValue: (o) => o.amount_cents },
    { key: "status", header: t("colStatus"), render: (o) => <OrderStatusBadge status={o.status} />, sortValue: (o) => o.status },
    {
      key: "actions", header: t("colActions"),
      render: (o) => (
        <Link href={`/app/billing/orders/${o.id}`}>
          <Button size="sm" variant="outline">{o.status === "pending" ? t("completePayment") : t("viewOrder")}</Button>
        </Link>
      ),
    },
  ];

  const paymentCols: DataColumn<Payment>[] = [
    { key: "date", header: t("colDate"), render: (p) => fmt(p.paid_at), sortValue: (p) => p.paid_at ?? "" },
    { key: "method", header: t("colMethod"), render: (p) => t(`method.${p.method}` as "method.card"), searchValue: (p) => p.method },
    { key: "amount", header: t("colAmount"), render: (p) => <Money cents={p.amount_cents} />, sortValue: (p) => p.amount_cents },
    { key: "status", header: t("colStatus"), render: (p) => <PaymentStatusBadge status={p.status} />, sortValue: (p) => p.status },
    { key: "ref", header: t("colRef"), render: (p) => <span className="text-xs text-muted-foreground">{p.gateway_ref ?? "—"}</span>, searchValue: (p) => p.gateway_ref ?? "" },
  ];

  const invoiceCols: DataColumn<Invoice>[] = [
    { key: "number", header: t("colInvoiceNumber"), render: (i) => <span className="font-semibold">{i.number}</span>, searchValue: (i) => i.number },
    { key: "date", header: t("colDate"), render: (i) => fmt(i.issued_at), sortValue: (i) => i.issued_at ?? "" },
    { key: "total", header: t("colAmount"), render: (i) => <Money cents={i.total_cents} currency={i.data?.currency} />, sortValue: (i) => i.total_cents },
    {
      key: "actions", header: t("colActions"),
      render: (i) => (
        <Link href={`/app/billing/invoices/${i.id}`}>
          <Button size="sm" variant="outline">{t("viewInvoice")}</Button>
        </Link>
      ),
    },
  ];

  if (q.isError) {
    return (
      <Card><CardContent className="space-y-3 py-6 text-center">
        <p className="text-sm text-muted-foreground">{tc("connectionError")}</p>
        <Button variant="outline" onClick={() => q.refetch()}>{tc("tryAgain")}</Button>
      </CardContent></Card>
    );
  }

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h2 className="text-lg font-bold">{t("myOrders")}</h2>
        <DataTable columns={orderCols} rows={orders} loading={q.isLoading} emptyText={t("noOrders")} searchPlaceholder={t("searchPayments")} />
        {orders.some((o) => o.status === "pending") && (
          <p className="text-xs text-muted-foreground">{t("pendingHint")}</p>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">{t("myPayments")}</h2>
        <DataTable columns={paymentCols} rows={payments} loading={q.isLoading} emptyText={t("noPayments")} searchPlaceholder={t("searchPayments")} />
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">{t("myInvoices")}</h2>
        <DataTable columns={invoiceCols} rows={invoices} loading={q.isLoading} emptyText={t("noInvoices")} searchPlaceholder={t("searchPayments")} />
      </section>
    </div>
  );
}
