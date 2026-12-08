"use client";
import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { BellRing, GraduationCap, Info, ShieldCheck, Trash2, UserCheck } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Modal, Skeleton } from "@/src/shared/ui";
import { useShell } from "@/src/widgets/app-shell";
import { IncomingLinkRequestsCard, LinkChildCard, firstApiError } from "@/src/features/link-guardian";
import {
  centerApproveGuardianLink,
  fetchGuardianChildren,
  fetchGuardianPortal,
  unlinkGuardianChild,
} from "@/src/entities/guardian";
import { useFormatDate } from "@/src/shared/lib/format";

function ProgressBar({ pct }: { pct: number | null }) {
  if (pct === null) return <span className="text-sm text-muted-foreground">—</span>;
  return (
    <span className="flex items-center gap-2">
      <span className="h-2 w-24 overflow-hidden rounded-full bg-border" role="img" aria-label={`${Math.round(pct)}%`}>
        <span className="block h-full rounded-full bg-accent-teal" style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
      </span>
      <b>{Math.round(pct)}%</b>
    </span>
  );
}

/**
 * Center approval of a minor's guardian link (managers of the CURRENT tenant
 * only). Backend gap, surfaced honestly in the UI: the API has no list of a
 * center's pending link requests — approval works on the request id, which
 * the guardian sees in their portal and shares with the center.
 */
function CenterLinkApprovalsCard() {
  const t = useTranslations("guardian");
  const tc = useTranslations("common");
  const { current } = useShell();
  const [requestId, setRequestId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const approve = useMutation({
    mutationFn: () => centerApproveGuardianLink(requestId.trim()),
    onSuccess: () => {
      setDone(true);
      setRequestId("");
    },
    onError: (e) => setError(firstApiError(e, tc("connectionError"))),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <UserCheck className="h-5 w-5 text-primary" aria-hidden /> {t("centerTitle")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">
          {t("centerHint", { tenant: current?.name ?? "" })}
        </p>
        <p className="flex items-start gap-2 rounded-lg bg-background px-3 py-2 text-xs text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {t("centerGapNote")}
        </p>
        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            setDone(false);
            if (requestId.trim()) approve.mutate();
          }}
        >
          <Input
            value={requestId}
            onChange={(e) => setRequestId(e.target.value)}
            placeholder={t("centerRequestIdPlaceholder")}
            aria-label={t("centerRequestIdPlaceholder")}
            dir="ltr"
          />
          <Button type="submit" disabled={!requestId.trim() || approve.isPending} className="shrink-0">
            {approve.isPending ? t("approving") : t("centerApproveButton")}
          </Button>
        </form>
        {error && <p role="alert" className="text-sm text-accent-live">{error}</p>}
        {done && <p className="text-sm font-semibold text-accent-teal">{t("centerApproveDone")}</p>}
      </CardContent>
    </Card>
  );
}

/**
 * Guardian portal home (FR-GRD-01/02): my linked children with real overall
 * progress + grade averages (GET /guardians/portal), the link-a-child flow,
 * incoming requests addressed to me as a student, and — for center managers —
 * minor link approvals. Privacy: progress, grades and live attendance only;
 * a child's chat is never exposed here (FR-COM-10).
 */
export function GuardianPage() {
  const t = useTranslations("guardian");
  const tc = useTranslations("common");
  const fmt = useFormatDate();
  const qc = useQueryClient();
  const { isManager } = useShell();
  const [unlinkTarget, setUnlinkTarget] = useState<{ linkId: string; name: string } | null>(null);
  const [unlinkError, setUnlinkError] = useState<string | null>(null);

  const portalQ = useQuery({ queryKey: ["guardians", "portal"], queryFn: fetchGuardianPortal, retry: false });
  const childrenQ = useQuery({ queryKey: ["guardians", "children"], queryFn: fetchGuardianChildren, retry: false });

  const linkIdByStudent = new Map((childrenQ.data?.children ?? []).map((c) => [c.student.id, c.link.id]));

  const unlink = useMutation({
    mutationFn: (linkId: string) => unlinkGuardianChild(linkId),
    onSuccess: () => {
      setUnlinkTarget(null);
      qc.invalidateQueries({ queryKey: ["guardians", "portal"] });
      qc.invalidateQueries({ queryKey: ["guardians", "children"] });
    },
    onError: (e) => setUnlinkError(firstApiError(e, tc("connectionError"))),
  });

  const overviews = portalQ.data?.children ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>

      <p className="flex items-start gap-2 rounded-xl border border-border bg-surface px-4 py-3 text-sm">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-accent-teal" aria-hidden />
        <span>{t("privacyNote")}</span>
      </p>

      <section aria-label={t("childrenTitle")} className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <GraduationCap className="h-5 w-5 text-primary" aria-hidden /> {t("childrenTitle")}
        </h2>
        {portalQ.isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-44 w-full" />
            <Skeleton className="h-44 w-full" />
          </div>
        ) : portalQ.isError ? (
          <Card>
            <CardContent className="space-y-3 py-6 text-center">
              <p className="text-muted-foreground">{tc("connectionError")}</p>
              <Button variant="outline" onClick={() => portalQ.refetch()}>{tc("tryAgain")}</Button>
            </CardContent>
          </Card>
        ) : overviews.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center">
              <p className="text-muted-foreground">{t("noChildren")}</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {overviews.map((ov) => {
              const linkId = linkIdByStudent.get(ov.student.id);
              return (
                <Card key={ov.student.id}>
                  <CardContent className="space-y-3 pt-5">
                    <div className="flex items-start gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground" aria-hidden>
                        {ov.student.name.trim().charAt(0)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-bold">{ov.student.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {ov.student.grade_level ?? "—"}
                          {ov.student.is_minor && <> · <Badge variant="outline">{t("minorBadge")}</Badge></>}
                        </p>
                      </div>
                      {linkId && (
                        <button
                          type="button"
                          className="ms-auto rounded-lg p-2 text-muted-foreground hover:text-accent-live"
                          aria-label={t("unlink")}
                          onClick={() => {
                            setUnlinkError(null);
                            setUnlinkTarget({ linkId, name: ov.student.name });
                          }}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden />
                        </button>
                      )}
                    </div>

                    <dl className="grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <dt className="text-muted-foreground">{t("overallProgress")}</dt>
                        <dd><ProgressBar pct={ov.progress.overall_percentage} /></dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">{t("gradeAverage")}</dt>
                        <dd className="font-bold">
                          {ov.grade_summary.overall_percentage !== null ? `${Math.round(ov.grade_summary.overall_percentage)}%` : "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">{t("centersCount")}</dt>
                        <dd className="font-semibold">{ov.tenants.length}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">{t("lastActivity")}</dt>
                        <dd className="font-semibold">{fmt(ov.last_activity_at)}</dd>
                      </div>
                    </dl>

                    {ov.academic_data !== "available" && (
                      <p className="text-xs text-muted-foreground">{t("noAcademicDataYet")}</p>
                    )}

                    <Link href={`/app/guardian/${ov.student.id}`} className="block">
                      <Button className="w-full" variant="outline">{t("viewChild")}</Button>
                    </Link>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <LinkChildCard />
        <div className="space-y-4">
          <IncomingLinkRequestsCard />
          {isManager && <CenterLinkApprovalsCard />}
          <Card>
            <CardContent className="flex items-start gap-3 pt-5">
              <BellRing className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />
              <div className="text-sm">
                <p className="font-bold">{t("alertsTitle")}</p>
                <p className="mt-1 text-muted-foreground">{t("alertsHint")}</p>
                <Link href="/app/notifications/preferences" className="mt-2 inline-block font-semibold text-primary hover:underline">
                  {t("alertsCta")}
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Modal open={!!unlinkTarget} onClose={() => setUnlinkTarget(null)} title={t("unlinkTitle")}>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">{t("unlinkConfirm", { name: unlinkTarget?.name ?? "" })}</p>
          {unlinkError && <p role="alert" className="text-sm text-accent-live">{unlinkError}</p>}
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={() => setUnlinkTarget(null)}>{tc("cancel")}</Button>
            <Button
              variant="live"
              className="flex-1"
              disabled={unlink.isPending}
              onClick={() => unlinkTarget && unlink.mutate(unlinkTarget.linkId)}
            >
              {t("unlink")}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
