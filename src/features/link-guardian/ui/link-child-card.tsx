"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Check, Copy, HeartHandshake, Info, X } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Skeleton } from "@/src/shared/ui";
import type { ApiError } from "@/src/shared/api";
import { OtpInput } from "@/src/features/auth";
import {
  approveGuardianLinkAsStudent,
  confirmGuardianLink,
  fetchMyLinkRequests,
  rejectGuardianLinkRequest,
  requestGuardianLink,
  type GuardianLinkRequest,
} from "@/src/entities/guardian";
import { useFormatDate } from "@/src/shared/lib/format";

/** First human-readable message out of the unified API error envelope. */
export function firstApiError(e: unknown, fallback: string): string {
  const err = e as ApiError | null;
  if (!err || typeof err !== "object" || !("status" in err)) return fallback;
  if (err.errors && typeof err.errors === "object" && !Array.isArray(err.errors)) {
    for (const msgs of Object.values(err.errors as Record<string, unknown>)) {
      if (Array.isArray(msgs) && msgs.length) return String(msgs[0]);
      if (typeof msgs === "string") return msgs;
    }
  }
  return err.message || fallback;
}

function StatusBadge({ status }: { status: string }) {
  const t = useTranslations("guardian");
  const variant = status === "approved" ? "teal" : status === "pending" ? "primary" : "outline";
  return <Badge variant={variant}>{t(`requestStatus.${status}` as "requestStatus.pending")}</Badge>;
}

function CopyId({ id }: { id: string }) {
  const t = useTranslations("guardian");
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs font-semibold hover:border-primary/50"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(id);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch { /* clipboard unavailable */ }
      }}
      aria-label={t("copyRequestId")}
    >
      {copied ? <Check className="h-3.5 w-3.5 text-accent-teal" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
      <span dir="ltr" className="max-w-40 truncate">{id}</span>
    </button>
  );
}

/** OTP confirmation block for one pending (non-minor) request. */
function ConfirmBlock({ request, debugOtp }: { request: GuardianLinkRequest; debugOtp?: string | null }) {
  const t = useTranslations("guardian");
  const tc = useTranslations("common");
  const qc = useQueryClient();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const confirm = useMutation({
    mutationFn: () => confirmGuardianLink(request.id, code),
    onSuccess: () => {
      setDone(true);
      qc.invalidateQueries({ queryKey: ["guardians", "children"] });
      qc.invalidateQueries({ queryKey: ["guardians", "portal"] });
      qc.invalidateQueries({ queryKey: ["guardians", "requests"] });
    },
    onError: (e) => setError(firstApiError(e, tc("connectionError"))),
  });

  if (done) {
    return (
      <p className="flex items-center gap-2 rounded-lg bg-accent-teal/10 px-3 py-2 text-sm font-semibold text-accent-teal">
        <Check className="h-4 w-4" aria-hidden /> {t("confirmDone")}
      </p>
    );
  }

  return (
    <div className="space-y-3 rounded-xl border border-border bg-background p-3">
      <p className="text-sm text-muted-foreground">{t("confirmHint")}</p>
      {debugOtp && (
        <p className="rounded-lg border border-dashed border-accent-live/60 px-3 py-2 text-center text-sm">
          {t("debugOtpHint")} <b dir="ltr" className="tracking-widest">{debugOtp}</b>
        </p>
      )}
      <OtpInput value={code} onChange={(v) => { setCode(v); setError(null); }} invalid={!!error} />
      {error && <p role="alert" className="text-center text-sm text-accent-live">{error}</p>}
      <Button className="w-full" disabled={code.length !== 6 || confirm.isPending} onClick={() => confirm.mutate()}>
        {confirm.isPending ? t("confirming") : t("confirmButton")}
      </Button>
    </div>
  );
}

function GuardianRequestRow({ request, debugOtp }: { request: GuardianLinkRequest; debugOtp?: string | null }) {
  const t = useTranslations("guardian");
  const tc = useTranslations("common");
  const fmt = useFormatDate();
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState(!!debugOtp);

  const cancel = useMutation({
    mutationFn: () => rejectGuardianLinkRequest(request.id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["guardians", "requests"] }),
    onError: (e) => setError(firstApiError(e, tc("connectionError"))),
  });

  return (
    <li className="space-y-3 rounded-xl border border-border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold" dir="ltr">{request.student_identifier}</span>
        {request.relation && <Badge variant="outline">{t(`relation.${request.relation}` as "relation.father")}</Badge>}
        <StatusBadge status={request.status} />
        <span className="ms-auto text-xs text-muted-foreground">{fmt(request.expires_at)}</span>
      </div>

      {request.status === "pending" && request.requires_center_approval && (
        <div className="space-y-2">
          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden /> {t("centerApprovalHint")}
          </p>
          <CopyId id={request.id} />
        </div>
      )}

      {request.status === "pending" && !request.requires_center_approval && (
        <div className="space-y-2">
          {showConfirm ? (
            <ConfirmBlock request={request} debugOtp={debugOtp} />
          ) : (
            <Button variant="outline" size="sm" onClick={() => setShowConfirm(true)}>{t("enterCode")}</Button>
          )}
        </div>
      )}

      {error && <p role="alert" className="text-sm text-accent-live">{error}</p>}

      {request.status === "pending" && (
        <Button variant="ghost" size="sm" className="text-accent-live" disabled={cancel.isPending} onClick={() => cancel.mutate()}>
          <X className="h-4 w-4" aria-hidden /> {t("cancelRequest")}
        </Button>
      )}
    </li>
  );
}

/**
 * Link-a-child card (FR-GRD-01): request by the student's mobile or student
 * code, then either confirm with the OTP sent to the student's mobile
 * (adults) or wait for the student's center to approve (minors).
 */
export function LinkChildCard() {
  const t = useTranslations("guardian");
  const tc = useTranslations("common");
  const qc = useQueryClient();
  const [identifier, setIdentifier] = useState("");
  const [relation, setRelation] = useState<"father" | "mother" | "other">("father");
  const [error, setError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<{ request: GuardianLinkRequest; debugOtp: string | null } | null>(null);

  const requestsQ = useQuery({ queryKey: ["guardians", "requests"], queryFn: fetchMyLinkRequests, retry: false });
  const myRequests = requestsQ.data?.as_guardian ?? [];

  const create = useMutation({
    mutationFn: () => requestGuardianLink({ student_identifier: identifier.trim(), relation }),
    onSuccess: (res) => {
      setLastResult({ request: res.link_request, debugOtp: res.debug_otp ?? null });
      setIdentifier("");
      qc.invalidateQueries({ queryKey: ["guardians", "requests"] });
    },
    onError: (e) => setError(firstApiError(e, tc("connectionError"))),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <HeartHandshake className="h-5 w-5 text-primary" aria-hidden /> {t("linkTitle")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            setLastResult(null);
            if (identifier.trim()) create.mutate();
          }}
        >
          <div>
            <label htmlFor="link-identifier" className="mb-1 block text-sm font-semibold">{t("identifierLabel")}</label>
            <Input
              id="link-identifier"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={t("identifierPlaceholder")}
              autoComplete="off"
            />
          </div>
          <div>
            <label htmlFor="link-relation" className="mb-1 block text-sm font-semibold">{t("relationLabel")}</label>
            <select
              id="link-relation"
              value={relation}
              onChange={(e) => setRelation(e.target.value as typeof relation)}
              className="min-h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary"
            >
              <option value="father">{t("relation.father")}</option>
              <option value="mother">{t("relation.mother")}</option>
              <option value="other">{t("relation.other")}</option>
            </select>
          </div>
          {error && <p role="alert" className="text-sm text-accent-live">{error}</p>}
          <Button type="submit" className="w-full" disabled={!identifier.trim() || create.isPending}>
            {create.isPending ? t("sending") : t("sendRequest")}
          </Button>
          <p className="text-xs text-muted-foreground">{t("linkFlowNote")}</p>
        </form>

        {lastResult && !myRequests.some((r) => r.id === lastResult.request.id) && (
          <GuardianRequestRow request={lastResult.request} debugOtp={lastResult.debugOtp} />
        )}

        <div>
          <h3 className="mb-2 text-sm font-bold">{t("myRequestsTitle")}</h3>
          {requestsQ.isLoading ? (
            <Skeleton className="h-20 w-full" />
          ) : requestsQ.isError ? (
            <p className="text-sm text-muted-foreground">{tc("connectionError")}</p>
          ) : myRequests.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noRequests")}</p>
          ) : (
            <ul className="space-y-3">
              {myRequests.map((r) => (
                <GuardianRequestRow
                  key={r.id}
                  request={r}
                  debugOtp={lastResult && lastResult.request.id === r.id ? lastResult.debugOtp : null}
                />
              ))}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * Incoming link requests addressed to ME as a student: approve (the link is
 * created at once) or reject. Minors never see an actionable approve here —
 * the backend routes them to center approval and says so.
 */
export function IncomingLinkRequestsCard() {
  const t = useTranslations("guardian");
  const tc = useTranslations("common");
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const requestsQ = useQuery({ queryKey: ["guardians", "requests"], queryFn: fetchMyLinkRequests, retry: false });
  const incoming = (requestsQ.data?.as_student ?? []).filter((r) => r.status === "pending");

  const approve = useMutation({
    mutationFn: (id: string) => approveGuardianLinkAsStudent(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["guardians", "requests"] });
      qc.invalidateQueries({ queryKey: ["guardians", "children"] });
    },
    onError: (e) => setError(firstApiError(e, tc("connectionError"))),
  });
  const reject = useMutation({
    mutationFn: (id: string) => rejectGuardianLinkRequest(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["guardians", "requests"] }),
    onError: (e) => setError(firstApiError(e, tc("connectionError"))),
  });

  if (!requestsQ.isLoading && incoming.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("incomingTitle")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {requestsQ.isLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : (
          <>
            {error && <p role="alert" className="text-sm text-accent-live">{error}</p>}
            <ul className="space-y-3">
              {incoming.map((r) => (
                <li key={r.id} className="space-y-2 rounded-xl border border-border p-3">
                  <p className="text-sm">
                    {t("incomingLine")} <b dir="ltr">{r.student_identifier}</b>
                    {r.relation && <> · {t(`relation.${r.relation}` as "relation.father")}</>}
                  </p>
                  {r.requires_center_approval ? (
                    <p className="flex items-start gap-2 text-sm text-muted-foreground">
                      <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden /> {t("incomingMinorNote")}
                    </p>
                  ) : (
                    <div className="flex gap-2">
                      <Button size="sm" disabled={approve.isPending} onClick={() => approve.mutate(r.id)}>
                        <Check className="h-4 w-4" aria-hidden /> {t("approve")}
                      </Button>
                      <Button size="sm" variant="outline" disabled={reject.isPending} onClick={() => reject.mutate(r.id)}>
                        <X className="h-4 w-4" aria-hidden /> {t("reject")}
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  );
}
