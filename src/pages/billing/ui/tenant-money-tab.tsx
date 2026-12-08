"use client";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Banknote, CheckCircle2 } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Skeleton } from "@/src/shared/ui";
import type { ApiError } from "@/src/shared/api";
import { useSessionStore } from "@/src/shared/lib/store";
import { fetchCourses } from "@/src/entities/course";
import { fetchMembers } from "@/src/entities/tenant";
import {
  fetchPayoutReport, fetchPayouts, fetchTenantPayments, recordCashPayment,
  type Order, type Payment, type Payout,
} from "@/src/entities/payment";
import { DataTable, type DataColumn } from "@/src/widgets/data-table";
import { MethodText, Money, OrderStatusBadge, PaymentStatusBadge, PurposeText, useFmtDate } from "./billing-bits";

function SectionError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const t = useTranslations("billing");
  const tc = useTranslations("common");
  const forbidden = (error as ApiError | null)?.code === "FORBIDDEN" || (error as ApiError | null)?.status === 403;
  return (
    <Card><CardContent className="space-y-3 py-6 text-center">
      <p className="text-sm text-muted-foreground">{forbidden ? t("noBillingPermission") : tc("connectionError")}</p>
      <Button variant="outline" onClick={onRetry}>{tc("tryAgain")}</Button>
    </CardContent></Card>
  );
}

/** Tenant money (billing.manage on the backend): payout report + payout rows,
 *  every order/payment on this tenant's courses, and manual cash recording
 *  (FR-PAY-06) which pays + enrolls the student instantly. */
export function TenantMoneyTab() {
  const t = useTranslations("billing");
  const tenantId = useSessionStore((s) => s.tenantId);
  const fmt = useFmtDate();
  const fmtT = useFmtDate(true);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const reportQ = useQuery({
    queryKey: ["billing", "payout-report", tenantId, from, to],
    queryFn: () => fetchPayoutReport(from || undefined, to || undefined),
    retry: false,
  });
  const payoutsQ = useQuery({ queryKey: ["billing", "payouts", tenantId], queryFn: fetchPayouts, retry: false });
  const tenantQ = useQuery({ queryKey: ["billing", "tenant-payments", tenantId], queryFn: fetchTenantPayments, retry: false });
  const membersQ = useQuery({ queryKey: ["tenancy", "members", tenantId], queryFn: fetchMembers, retry: false });

  const memberName = useMemo(() => {
    const map = new Map((membersQ.data?.members ?? []).map((m) => [m.user_id, m.name]));
    return (userId: string | null) => (userId ? map.get(userId) ?? "—" : "—");
  }, [membersQ.data]);

  const report = reportQ.data?.report;

  const orderCols: DataColumn<Order>[] = [
    {
      key: "item", header: t("colItem"), searchValue: (o) => o.purpose,
      render: (o) => (
        <span>
          <span className="font-semibold"><PurposeText order={o} /></span>
          <span className="block text-xs font-normal text-muted-foreground">{fmtT(o.created_at)}</span>
        </span>
      ),
    },
    { key: "student", header: t("colStudent"), render: (o) => memberName(o.student_user_id ?? o.payer_user_id), searchValue: (o) => memberName(o.student_user_id ?? o.payer_user_id) },
    { key: "amount", header: t("colAmount"), render: (o) => <Money cents={o.amount_cents} currency={o.currency} />, sortValue: (o) => o.amount_cents },
    { key: "status", header: t("colStatus"), render: (o) => <OrderStatusBadge status={o.status} />, sortValue: (o) => o.status },
  ];

  const paymentCols: DataColumn<Payment>[] = [
    { key: "date", header: t("colDate"), render: (p) => fmtT(p.paid_at), sortValue: (p) => p.paid_at ?? "" },
    { key: "method", header: t("colMethod"), render: (p) => <MethodText method={p.method} />, searchValue: (p) => p.method },
    { key: "amount", header: t("colAmount"), render: (p) => <Money cents={p.amount_cents} />, sortValue: (p) => p.amount_cents },
    { key: "status", header: t("colStatus"), render: (p) => <PaymentStatusBadge status={p.status} />, sortValue: (p) => p.status },
  ];

  const payoutCols: DataColumn<Payout>[] = [
    { key: "period", header: t("colPeriod"), render: (p) => `${fmt(p.period_start)} — ${fmt(p.period_end)}`, searchValue: (p) => `${p.period_start} ${p.period_end}` },
    { key: "amount", header: t("colAmount"), render: (p) => <Money cents={p.amount_cents} />, sortValue: (p) => p.amount_cents },
    {
      key: "status", header: t("colStatus"), sortValue: (p) => p.status,
      render: (p) => <Badge variant={p.status === "paid" ? "teal" : "outline"}>{t(`payoutStatus.${p.status}` as "payoutStatus.pending")}</Badge>,
    },
  ];

  return (
    <div className="space-y-8">
      <CashPaymentForm />

      <section className="space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <h2 className="text-lg font-bold">{t("payoutReportTitle")}</h2>
          <span className="ms-auto flex flex-wrap items-end gap-2">
            <span>
              <label htmlFor="rep-from" className="mb-1 block text-xs font-semibold">{t("fromDate")}</label>
              <Input id="rep-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="min-h-10" />
            </span>
            <span>
              <label htmlFor="rep-to" className="mb-1 block text-xs font-semibold">{t("toDate")}</label>
              <Input id="rep-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} className="min-h-10" />
            </span>
          </span>
        </div>
        {reportQ.isLoading ? <Skeleton className="h-28 w-full rounded-2xl" /> : reportQ.isError ? (
          <SectionError error={reportQ.error} onRetry={() => reportQ.refetch()} />
        ) : report ? (
          <Card>
            <CardContent className="space-y-4 py-5">
              <p className="flex flex-wrap items-baseline gap-2">
                <span className="text-sm text-muted-foreground">{t("totalCollected")}</span>
                <span className="text-3xl font-bold text-primary"><Money cents={report.collected_cents} /></span>
                <span className="text-xs text-muted-foreground">{from || to ? `${fmt(from || null)} — ${fmt(to || null)}` : t("allTime")}</span>
              </p>
              {report.by_method.length > 0 ? (
                <ul className="divide-y divide-border">
                  {report.by_method.map((m) => (
                    <li key={m.method} className="flex items-center gap-3 py-2 text-sm">
                      <MethodText method={m.method} />
                      <span className="text-muted-foreground">{t("paymentsCount", { count: m.count })}</span>
                      <span className="ms-auto"><Money cents={m.total_cents} /></span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">{t("noPayments")}</p>
              )}
            </CardContent>
          </Card>
        ) : null}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">{t("payoutsTitle")}</h2>
        {payoutsQ.isError ? (
          <SectionError error={payoutsQ.error} onRetry={() => payoutsQ.refetch()} />
        ) : (
          <DataTable columns={payoutCols} rows={payoutsQ.data?.payouts ?? []} loading={payoutsQ.isLoading} emptyText={t("noPayouts")} searchPlaceholder={t("searchPayments")} />
        )}
        <p className="text-xs text-muted-foreground">{t("payoutsNote")}</p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">{t("tenantOrders")}</h2>
        {tenantQ.isError ? (
          <SectionError error={tenantQ.error} onRetry={() => tenantQ.refetch()} />
        ) : (
          <DataTable columns={orderCols} rows={tenantQ.data?.orders ?? []} loading={tenantQ.isLoading} emptyText={t("noOrders")} searchPlaceholder={t("searchPayments")} />
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">{t("tenantPayments")}</h2>
        {tenantQ.isError ? (
          <SectionError error={tenantQ.error} onRetry={() => tenantQ.refetch()} />
        ) : (
          <DataTable columns={paymentCols} rows={tenantQ.data?.payments ?? []} loading={tenantQ.isLoading} emptyText={t("noPayments")} searchPlaceholder={t("searchPayments")} />
        )}
      </section>
    </div>
  );
}

/** FR-PAY-06: record a cash payment at the center desk. The backend creates a
 *  PAID order + payment and enrolls the student immediately. Amount is
 *  optional — empty means the course's full price; the UI sends cents. */
function CashPaymentForm() {
  const t = useTranslations("billing");
  const tc = useTranslations("common");
  const tenantId = useSessionStore((s) => s.tenantId);
  const qc = useQueryClient();
  const [courseId, setCourseId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const coursesQ = useQuery({ queryKey: ["academics", "courses", tenantId], queryFn: fetchCourses, retry: false });
  const membersQ = useQuery({ queryKey: ["tenancy", "members", tenantId], queryFn: fetchMembers, retry: false });
  const paidCourses = (coursesQ.data?.courses ?? []).filter((c) => c.price_cents > 0);
  const students = (membersQ.data?.members ?? []).filter((m) => m.role === "student");
  const selectedCourse = paidCourses.find((c) => c.id === courseId);

  const mut = useMutation({
    mutationFn: () => {
      const amountCents = amount.trim() === "" ? undefined : Math.round(parseFloat(amount) * 100);
      return recordCashPayment({ course_id: courseId, student_user_id: studentId, ...(amountCents ? { amount_cents: amountCents } : {}) });
    },
    onSuccess: (res) => {
      setError(null);
      setDone(res.order.id);
      setAmount("");
      qc.invalidateQueries({ queryKey: ["billing", "tenant-payments"] });
      qc.invalidateQueries({ queryKey: ["billing", "payout-report"] });
      qc.invalidateQueries({ queryKey: ["academics", "course-students"] });
    },
    onError: (e) => {
      const err = e as unknown as ApiError;
      setDone(null);
      setError(err?.code === "FORBIDDEN" ? t("errors.cashForbidden") : err?.code === "NOT_FOUND" ? t("errors.NOT_FOUND") : err?.message || tc("connectionError"));
    },
  });

  const inputCls = "min-h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm";

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Banknote className="h-5 w-5 text-accent-teal" aria-hidden /> {t("cashTitle")}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="mb-4 text-sm text-muted-foreground">{t("cashHint")}</p>
        <form
          className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
          onSubmit={(e) => { e.preventDefault(); setError(null); setDone(null); mut.mutate(); }}
        >
          <span>
            <label htmlFor="cash-course" className="mb-1 block text-sm font-semibold">{t("cashCourse")}</label>
            <select id="cash-course" required value={courseId} onChange={(e) => setCourseId(e.target.value)} className={inputCls}>
              <option value="">{t("chooseCourse")}</option>
              {paidCourses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </span>
          <span>
            <label htmlFor="cash-student" className="mb-1 block text-sm font-semibold">{t("cashStudent")}</label>
            <select id="cash-student" required value={studentId} onChange={(e) => setStudentId(e.target.value)} className={inputCls}>
              <option value="">{t("chooseStudent")}</option>
              {students.map((s) => <option key={s.user_id} value={s.user_id}>{s.name ?? s.mobile ?? s.user_id}</option>)}
            </select>
          </span>
          <span>
            <label htmlFor="cash-amount" className="mb-1 block text-sm font-semibold">{t("cashAmount")} ({t("currency")})</label>
            <Input
              id="cash-amount" type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)}
              placeholder={selectedCourse ? String(selectedCourse.price_cents / 100) : t("cashAmountOptional")}
            />
          </span>
          <span className="flex items-end">
            <Button type="submit" className="w-full" disabled={mut.isPending || !courseId || !studentId}>
              {mut.isPending ? t("processing") : t("cashSubmit")}
            </Button>
          </span>
        </form>
        {coursesQ.isError || membersQ.isError ? (
          <p className="mt-3 text-sm text-muted-foreground">{tc("connectionError")}</p>
        ) : null}
        {error && <p className="mt-3 text-sm text-accent-live" role="alert">{error}</p>}
        {done && (
          <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-accent-teal" role="status">
            <CheckCircle2 className="h-4 w-4" aria-hidden /> {t("cashSuccess")}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
