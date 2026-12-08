"use client";
import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ArrowRight, Check, Info, PhoneCall, X } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Skeleton } from "@/src/shared/ui";
import { decideVerification, fetchVerification, type VerificationDecisionBody } from "@/src/entities/platform";
import { fetchPlans } from "@/src/entities/payment";
import { useFormatDate } from "@/src/shared/lib/format";
import { TenantStatusBadge, TenantTypeBadge, useAdminError } from "./admin-bits";

type Mode = "activate" | "follow_up" | "reject";

/**
 * Verification review (FR-ADM-01): tenant + owner data, preview activity
 * (what the demo seed shows + members joined during preview) and the full
 * review history — then ONE decision endpoint:
 * POST /platform/verifications/{tenant}/decision
 * {decision: activate|reject|follow_up, reason (required on reject),
 *  notes, call_notes, plan_id?, trial_days?} — platform_admin only; a
 * support account gets the backend's read-only 403, translated here.
 */
export function AdminVerificationDetailPage({ tenantId }: { tenantId: string }) {
  const t = useTranslations("admin");
  const tc = useTranslations("common");
  const fmt = useFormatDate();
  const qc = useQueryClient();
  const adminError = useAdminError();

  const q = useQuery({ queryKey: ["platform", "verification", tenantId], queryFn: () => fetchVerification(tenantId), retry: false });
  const plansQ = useQuery({ queryKey: ["billing", "plans"], queryFn: fetchPlans, retry: false });

  const [mode, setMode] = useState<Mode>("activate");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [callNotes, setCallNotes] = useState("");
  const [planId, setPlanId] = useState("");
  const [trialDays, setTrialDays] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [doneDecision, setDoneDecision] = useState<string | null>(null);

  const decide = useMutation({
    mutationFn: (body: VerificationDecisionBody) => decideVerification(tenantId, body),
    onSuccess: (res) => {
      setDoneDecision(res.review.decision);
      qc.invalidateQueries({ queryKey: ["platform", "verification", tenantId] });
      qc.invalidateQueries({ queryKey: ["platform", "verifications"] });
      qc.invalidateQueries({ queryKey: ["platform", "dashboard"] });
      qc.invalidateQueries({ queryKey: ["platform", "tenants"] });
    },
    onError: (e) => setError(adminError(e)),
  });

  const submit = () => {
    setError(null);
    if (mode === "reject" && !reason.trim()) {
      setError(t("reasonRequired"));
      return;
    }
    const body: VerificationDecisionBody = { decision: mode };
    if (mode === "reject") body.reason = reason.trim();
    if (notes.trim()) body.notes = notes.trim();
    if (callNotes.trim()) body.call_notes = callNotes.trim();
    if (mode === "activate") {
      if (planId) body.plan_id = planId;
      const days = Number(trialDays);
      if (trialDays && Number.isInteger(days) && days >= 1 && days <= 365) body.trial_days = days;
    }
    decide.mutate(body);
  };

  const v = q.data?.verification;

  return (
    <div className="space-y-6">
      <Link href="/admin/verifications" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
        <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden /> {t("backToQueue")}
      </Link>

      {q.isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      ) : q.isError || !v ? (
        <Card>
          <CardContent className="space-y-3 py-8 text-center">
            <p className="text-muted-foreground">{tc("connectionError")}</p>
            <Button variant="outline" onClick={() => q.refetch()}>{tc("tryAgain")}</Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div>
            <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold">
              {v.name}
              <TenantTypeBadge type={v.type} />
              <TenantStatusBadge status={v.status} />
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {v.address ?? "—"}
              {v.subdomain && <> · <span dir="ltr">{v.subdomain}</span></>}
              {" · "}{fmt(v.created_at)}
            </p>
          </div>

          <div className="grid items-start gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>{t("ownersTitle")}</CardTitle></CardHeader>
              <CardContent>
                {v.owners.length === 0 ? (
                  <p className="text-sm text-muted-foreground">{t("noOwner")}</p>
                ) : (
                  <ul className="space-y-2">
                    {v.owners.map((o) => (
                      <li key={o.user_id} className="flex flex-wrap items-center gap-2 text-sm">
                        <b>{o.name ?? "—"}</b>
                        <span dir="ltr" className="text-muted-foreground">{o.mobile ?? ""}</span>
                        <Badge variant="outline">{o.role}</Badge>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-3 text-sm text-muted-foreground">{t("membersCount", { count: v.members_count })}</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>{t("previewTitle")}</CardTitle></CardHeader>
              <CardContent>
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <div><dt className="text-muted-foreground">{t("previewCourses")}</dt><dd className="text-lg font-bold">{v.preview_activity.demo.courses}</dd></div>
                  <div><dt className="text-muted-foreground">{t("previewStudents")}</dt><dd className="text-lg font-bold">{v.preview_activity.demo.students}</dd></div>
                  <div><dt className="text-muted-foreground">{t("previewExams")}</dt><dd className="text-lg font-bold">{v.preview_activity.demo.exams}</dd></div>
                  <div><dt className="text-muted-foreground">{t("previewMembers")}</dt><dd className="text-lg font-bold">{v.preview_activity.members_count}</dd></div>
                </dl>
                <p className="mt-2 text-xs text-muted-foreground">{t("previewNote")}</p>
              </CardContent>
            </Card>
          </div>

          {v.reviews.length > 0 && (
            <Card>
              <CardHeader><CardTitle>{t("reviewsTitle")}</CardTitle></CardHeader>
              <CardContent>
                <ul className="space-y-3">
                  {v.reviews.map((r) => (
                    <li key={r.id} className="rounded-xl border border-border p-3 text-sm">
                      <span className="flex flex-wrap items-center gap-2">
                        <Badge variant={r.decision === "activate" ? "teal" : r.decision === "reject" ? "live" : "primary"}>
                          {t(`decision.${r.decision}` as "decision.activate")}
                        </Badge>
                        <span className="text-xs text-muted-foreground">{fmt(r.created_at)}</span>
                        {r.trial_days !== null && <span className="text-xs">{t("reviewTrialDays", { days: r.trial_days })}</span>}
                      </span>
                      {r.reason && <p className="mt-1"><b>{t("reasonLabel")}:</b> {r.reason}</p>}
                      {r.notes && <p className="mt-1 text-muted-foreground">{r.notes}</p>}
                      {r.call_notes && (
                        <p className="mt-1 flex items-start gap-1 text-muted-foreground">
                          <PhoneCall className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {r.call_notes}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {doneDecision ? (
            <Card className="border-accent-teal/60">
              <CardContent className="space-y-3 py-6 text-center">
                <Check className="mx-auto h-10 w-10 text-accent-teal" aria-hidden />
                <p className="font-bold">{t("decisionDoneTitle")}</p>
                <p className="text-sm text-muted-foreground">{t(`decisionDone.${doneDecision}` as "decisionDone.activate")}</p>
                <Link href="/admin/verifications"><Button variant="outline">{t("backToQueue")}</Button></Link>
              </CardContent>
            </Card>
          ) : v.status !== "pending_verification" ? (
            <p className="flex items-start gap-2 rounded-xl border border-border bg-surface px-4 py-3 text-sm">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden /> {t("alreadyDecidedNote")}
            </p>
          ) : (
            <Card>
              <CardHeader><CardTitle>{t("decisionTitle")}</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div role="tablist" aria-label={t("decisionTitle")} className="flex flex-wrap gap-2">
                  {(["activate", "follow_up", "reject"] as Mode[]).map((m) => (
                    <button
                      key={m}
                      role="tab"
                      aria-selected={mode === m}
                      onClick={() => setMode(m)}
                      className={`min-h-10 rounded-full px-4 text-sm font-semibold ${
                        mode === m
                          ? m === "reject"
                            ? "bg-accent-live text-white"
                            : "bg-primary text-white"
                          : "border border-border bg-surface text-muted-foreground"
                      }`}
                    >
                      {t(`decision.${m}` as "decision.activate")}
                    </button>
                  ))}
                </div>

                {mode === "activate" && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="decision-plan" className="mb-1 block text-sm font-semibold">{t("planLabel")}</label>
                      <select
                        id="decision-plan"
                        value={planId}
                        onChange={(e) => setPlanId(e.target.value)}
                        className="min-h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary"
                      >
                        <option value="">{t("planDefault")}</option>
                        {(plansQ.data?.plans ?? []).map((p) => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="decision-trial" className="mb-1 block text-sm font-semibold">{t("trialDaysLabel")}</label>
                      <Input id="decision-trial" type="number" min={1} max={365} value={trialDays} onChange={(e) => setTrialDays(e.target.value)} dir="ltr" placeholder="14" />
                    </div>
                  </div>
                )}

                {mode === "reject" && (
                  <div>
                    <label htmlFor="decision-reason" className="mb-1 block text-sm font-semibold">{t("reasonLabel")} *</label>
                    <textarea
                      id="decision-reason"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      rows={3}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                      placeholder={t("reasonPlaceholder")}
                    />
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="decision-notes" className="mb-1 block text-sm font-semibold">{t("notesLabel")}</label>
                    <textarea
                      id="decision-notes"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      rows={2}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label htmlFor="decision-call-notes" className="mb-1 block text-sm font-semibold">{t("callNotesLabel")}</label>
                    <textarea
                      id="decision-call-notes"
                      value={callNotes}
                      onChange={(e) => setCallNotes(e.target.value)}
                      rows={2}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                    />
                  </div>
                </div>

                {error && <p role="alert" className="text-sm text-accent-live">{error}</p>}

                <Button
                  variant={mode === "reject" ? "live" : "primary"}
                  disabled={decide.isPending}
                  onClick={submit}
                  className="w-full sm:w-auto"
                >
                  {mode === "reject" ? <X className="h-4 w-4" aria-hidden /> : <Check className="h-4 w-4" aria-hidden />}
                  {decide.isPending ? t("deciding") : t(`decision.${mode}` as "decision.activate")}
                </Button>
                <p className="text-xs text-muted-foreground">{t("decisionAdminOnlyNote")}</p>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
