"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ArrowRight, Printer } from "lucide-react";
import { Button, Card, CardContent, Skeleton } from "@/src/shared/ui";
import { fetchInvoice } from "@/src/entities/payment";
import { Money, OrderStatusBadge, PayeeText, useFmtDate } from "./billing-bits";

/**
 * Invoice detail (GET /billing/invoices/{id}) — a clean printable sheet.
 * Lines come from the invoice's own `data.lines` snapshot written by the
 * backend when the order was paid. Backend PDF generation is deferred
 * (pdf_path stays null), so printing this sheet is the paper copy.
 */
export function InvoicePage() {
  const t = useTranslations("billing");
  const tc = useTranslations("common");
  const params = useParams<{ invoiceId: string }>();
  const invoiceId = params?.invoiceId ?? "";
  const fmt = useFmtDate(true);

  const q = useQuery({ queryKey: ["billing", "invoice", invoiceId], queryFn: () => fetchInvoice(invoiceId), retry: false });

  if (q.isLoading) return <Skeleton className="h-96 rounded-2xl" />;
  if (q.isError || !q.data) {
    return (
      <div className="space-y-4">
        <BackLink />
        <Card><CardContent className="space-y-3 py-6 text-center">
          <p className="text-sm text-muted-foreground">{tc("connectionError")}</p>
          <Button variant="outline" onClick={() => q.refetch()}>{tc("tryAgain")}</Button>
        </CardContent></Card>
      </div>
    );
  }

  const { invoice, order } = q.data;
  const lines = invoice.data?.lines?.length
    ? invoice.data.lines
    : [{ description: invoice.data?.purpose ?? order?.purpose ?? "—", amount_cents: invoice.total_cents }];

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="no-print flex items-center gap-2">
        <BackLink />
        <span className="ms-auto">
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" aria-hidden /> {t("printInvoice")}
          </Button>
        </span>
      </div>

      <Card className="print-area">
        <CardContent className="space-y-6 py-6">
          <div className="flex flex-wrap items-start gap-3 border-b border-border pb-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/logo-horizontal.svg" alt="SML" className="h-10 w-auto" />
            <span className="ms-auto text-end">
              <span className="block text-lg font-bold">{t("invoiceTitle")}</span>
              <span className="block text-sm text-muted-foreground">{invoice.number}</span>
            </span>
          </div>

          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">{t("colDate")}</dt>
              <dd className="font-semibold">{fmt(invoice.issued_at)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t("payeeLabel")}</dt>
              <dd className="font-semibold">{order ? <PayeeText order={order} /> : "—"}</dd>
            </div>
            {order && (
              <div>
                <dt className="text-muted-foreground">{t("colStatus")}</dt>
                <dd><OrderStatusBadge status={order.status} /></dd>
              </div>
            )}
            {order && (
              <div>
                <dt className="text-muted-foreground">{t("colType")}</dt>
                <dd className="font-semibold">{t(`purpose.${order.purpose}` as "purpose.course_enrollment")}</dd>
              </div>
            )}
          </dl>

          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-start">
                <th className="py-2 text-start font-semibold">{t("colDescription")}</th>
                <th className="py-2 text-end font-semibold">{t("colAmount")}</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((line, i) => (
                <tr key={i} className="border-b border-border">
                  <td className="break-words py-2.5">
                    {line.description === "course_enrollment" || line.description === "platform_subscription"
                      ? t(`purpose.${line.description}`)
                      : line.description}
                  </td>
                  <td className="py-2.5 text-end"><Money cents={line.amount_cents} currency={invoice.data?.currency ?? order?.currency} /></td>
                </tr>
              ))}
              <tr>
                <td className="py-3 font-bold">{t("totalLabel")}</td>
                <td className="py-3 text-end text-lg"><Money cents={invoice.total_cents} currency={invoice.data?.currency ?? order?.currency} /></td>
              </tr>
            </tbody>
          </table>

          {!invoice.pdf_path && (
            <p className="no-print text-xs text-muted-foreground">{t("pdfNote")}</p>
          )}
        </CardContent>
      </Card>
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
