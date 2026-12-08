"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ArrowRight, BellRing, ClipboardCheck, CreditCard, TrendingUp, Video } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Skeleton } from "@/src/shared/ui";
import { DataTable, type DataColumn } from "@/src/widgets/data-table";
import { firstApiError } from "@/src/features/link-guardian";
import { useBuyCourse } from "@/src/features/pay-order";
import { fetchCourses } from "@/src/entities/course";
import {
  fetchChildOverview,
  fetchChildrenLiveAttendance,
  type ChildGrade,
  type ChildLiveAttendance,
} from "@/src/entities/guardian";
import {
  fetchNotificationPreferences,
  updateGuardianAlertSettings,
} from "@/src/entities/notification";
import { formatCents } from "@/src/entities/payment";
import { formatDuration, useFormatDate } from "@/src/shared/lib/format";

function StatCard({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 pt-5">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">{icon}</span>
        <span>
          <span className="block text-xs text-muted-foreground">{label}</span>
          <b className="text-lg">{value}</b>
        </span>
      </CardContent>
    </Card>
  );
}

/** FR-GRD-03: the low-score alert threshold for THIS child (default 50%). */
function AlertThresholdCard({ studentId }: { studentId: string }) {
  const t = useTranslations("guardian");
  const tc = useTranslations("common");
  const qc = useQueryClient();
  const prefsQ = useQuery({ queryKey: ["notifications", "preferences"], queryFn: fetchNotificationPreferences, retry: false });
  const settings = prefsQ.data?.guardian_alert_settings ?? [];
  const mine = settings.find((s) => s.student_user_id === studentId);
  const fallback = settings.find((s) => s.student_user_id === null);
  const current = mine?.low_score_threshold ?? fallback?.low_score_threshold ?? 50;

  const [value, setValue] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    setValue(String(current));
  }, [current]);

  const save = useMutation({
    mutationFn: () => updateGuardianAlertSettings({ student_user_id: studentId, low_score_threshold: Number(value) }),
    onSuccess: () => {
      setSaved(true);
      qc.invalidateQueries({ queryKey: ["notifications", "preferences"] });
    },
    onError: (e) => setError(firstApiError(e, tc("connectionError"))),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BellRing className="h-5 w-5 text-primary" aria-hidden /> {t("thresholdTitle")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">{t("thresholdHint")}</p>
        {prefsQ.isLoading ? (
          <Skeleton className="h-10 w-full" />
        ) : (
          <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              setError(null);
              setSaved(false);
              const n = Number(value);
              if (Number.isInteger(n) && n >= 0 && n <= 100) save.mutate();
              else setError(t("thresholdInvalid"));
            }}
          >
            <div className="flex-1">
              <label htmlFor="threshold-input" className="mb-1 block text-sm font-semibold">{t("thresholdLabel")}</label>
              <Input
                id="threshold-input"
                type="number"
                min={0}
                max={100}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                dir="ltr"
              />
            </div>
            <Button type="submit" disabled={save.isPending}>{tc("save")}</Button>
          </form>
        )}
        {!mine && !prefsQ.isLoading && <p className="text-xs text-muted-foreground">{t("thresholdUsingDefault")}</p>}
        {error && <p role="alert" className="text-sm text-accent-live">{error}</p>}
        {saved && <p className="text-sm font-semibold text-accent-teal">{t("thresholdSaved")}</p>}
      </CardContent>
    </Card>
  );
}

type BuyableCourse = { id: string; title: string; price_cents: number; tenant_id: string };

function BuyCourseRow({ course, studentId }: { course: BuyableCourse; studentId: string }) {
  const t = useTranslations("guardian");
  const tb = useTranslations("billing");
  const { buy, pending, error } = useBuyCourse(course.id);
  return (
    <li className="flex flex-wrap items-center gap-2 rounded-xl border border-border p-3">
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{course.title}</span>
        <span className="text-xs text-muted-foreground">{formatCents(course.price_cents)} {tb("currency")}</span>
      </span>
      <Button size="sm" disabled={pending} onClick={() => buy(studentId)}>
        <CreditCard className="h-4 w-4" aria-hidden /> {pending ? tb("processing") : t("buyForChild")}
      </Button>
      {error && <span role="alert" className="w-full text-xs text-accent-live">{error}</span>}
    </li>
  );
}

/**
 * Buy a course for this child (phase 5 panel, child preselected). The
 * catalog comes from the currently selected tenant context — the same
 * documented limit as the learn-page panel: without a tenant context the
 * catalog is unavailable and the section says so instead of faking data.
 * The backend verifies the guardian↔child link on every order.
 */
function BuyCoursesCard({ studentId, enrolledCourseIds }: { studentId: string; enrolledCourseIds: Set<string> }) {
  const t = useTranslations("guardian");
  const catalogQ = useQuery({ queryKey: ["guardian", "buy-catalog"], queryFn: fetchCourses, retry: false });
  const buyable = (catalogQ.data?.courses ?? []).filter(
    (c) => c.status === "published" && c.price_cents > 0 && !enrolledCourseIds.has(c.id)
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CreditCard className="h-5 w-5 text-primary" aria-hidden /> {t("buyTitle")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {catalogQ.isLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : catalogQ.isError || buyable.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("buyEmpty")}</p>
        ) : (
          <ul className="space-y-2">
            {buyable.map((c) => (
              <BuyCourseRow key={c.id} course={c} studentId={studentId} />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * Child detail (FR-GRD-02): unified cross-tenant overview — progress per
 * course, real exam grades, live attendance, the low-score alert threshold
 * and course purchase. Grades live INSIDE the overview payload on the
 * backend (there is no separate grades endpoint).
 */
export function GuardianChildPage({ studentId }: { studentId: string }) {
  const t = useTranslations("guardian");
  const tc = useTranslations("common");
  const fmt = useFormatDate();

  const overviewQ = useQuery({
    queryKey: ["guardians", "child-overview", studentId],
    queryFn: () => fetchChildOverview(studentId),
    retry: false,
  });
  const attendanceQ = useQuery({
    queryKey: ["guardians", "children-live-attendance"],
    queryFn: fetchChildrenLiveAttendance,
    retry: false,
  });

  const ov = overviewQ.data;
  const myAttendance: ChildLiveAttendance[] = (attendanceQ.data?.children_live_attendance ?? []).filter(
    (a) => a.student_user_id === studentId
  );

  const gradeColumns: DataColumn<ChildGrade & { id: string }>[] = [
    { key: "exam", header: t("gradeExam"), render: (g) => <span className="font-semibold">{g.exam_title}</span>, searchValue: (g) => g.exam_title, sortValue: (g) => g.exam_title },
    {
      key: "score",
      header: t("gradeScore"),
      render: (g) => (g.score !== null && g.total_points !== null ? `${g.score} / ${g.total_points}` : "—"),
      sortValue: (g) => g.score ?? -1,
    },
    {
      key: "pct",
      header: t("gradePercentage"),
      render: (g) => (g.percentage !== null ? `${Math.round(g.percentage)}%` : "—"),
      sortValue: (g) => g.percentage ?? -1,
    },
    {
      key: "result",
      header: t("gradeResult"),
      render: (g) =>
        g.grading_status === "pending_manual_grading" ? (
          <Badge variant="outline">{t("gradingPending")}</Badge>
        ) : g.passed === null ? (
          "—"
        ) : g.passed ? (
          <Badge variant="teal">{t("passed")}</Badge>
        ) : (
          <Badge variant="live">{t("failed")}</Badge>
        ),
    },
    { key: "date", header: t("gradeDate"), render: (g) => fmt(g.submitted_at), sortValue: (g) => g.submitted_at ?? "" },
  ];

  return (
    <div className="space-y-6">
      <Link href="/app/guardian" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
        <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden /> {t("backToPortal")}
      </Link>

      {overviewQ.isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-64" />
          <div className="grid gap-4 sm:grid-cols-3">
            <Skeleton className="h-24 w-full" /><Skeleton className="h-24 w-full" /><Skeleton className="h-24 w-full" />
          </div>
          <Skeleton className="h-64 w-full" />
        </div>
      ) : overviewQ.isError || !ov ? (
        <Card>
          <CardContent className="space-y-3 py-8 text-center">
            <p className="font-bold">{t("childLoadErrorTitle")}</p>
            <p className="text-sm text-muted-foreground">{t("childLoadError")}</p>
            <Button variant="outline" onClick={() => overviewQ.refetch()}>{tc("tryAgain")}</Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div>
            <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold">
              {ov.student.name}
              {ov.student.is_minor && <Badge variant="outline">{t("minorBadge")}</Badge>}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {ov.student.grade_level ?? "—"} · <span dir="ltr">{ov.student.mobile}</span> · {t("lastActivity")}: {fmt(ov.last_activity_at)}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard
              label={t("overallProgress")}
              value={ov.progress.overall_percentage !== null ? `${Math.round(ov.progress.overall_percentage)}%` : "—"}
              icon={<TrendingUp className="h-5 w-5" aria-hidden />}
            />
            <StatCard
              label={t("gradeAverage")}
              value={ov.grade_summary.overall_percentage !== null ? `${Math.round(ov.grade_summary.overall_percentage)}%` : "—"}
              icon={<ClipboardCheck className="h-5 w-5" aria-hidden />}
            />
            <StatCard
              label={t("liveSessionsAttended")}
              value={String(myAttendance.length)}
              icon={<Video className="h-5 w-5" aria-hidden />}
            />
          </div>

          <section aria-label={t("coursesTitle")} className="space-y-3">
            <h2 className="text-lg font-bold">{t("coursesTitle")}</h2>
            {ov.tenants.length === 0 ? (
              <Card><CardContent className="py-6 text-center text-muted-foreground">{t("noTenants")}</CardContent></Card>
            ) : (
              ov.tenants.map((tenant) => (
                <Card key={tenant.tenant_id}>
                  <CardHeader>
                    <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                      {tenant.tenant_name ?? tenant.tenant_id}
                      <Badge variant="outline">{t(`tenantType.${tenant.tenant_type ?? "center"}` as "tenantType.center")}</Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {tenant.courses.length === 0 ? (
                      <p className="text-sm text-muted-foreground">{t("noCoursesInTenant")}</p>
                    ) : (
                      <ul className="space-y-3">
                        {tenant.courses.map((course) => (
                          <li key={course.id} className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-sm">
                              <span className="font-semibold">{course.title ?? course.id}</span>
                              {course.subject && <span className="text-muted-foreground">· {course.subject}</span>}
                              <span className="ms-auto text-xs text-muted-foreground">
                                {course.progress
                                  ? t("progressLine", {
                                      done: course.progress.completed_lessons,
                                      total: course.progress.total_lessons,
                                      pct: Math.round(course.progress.percentage),
                                    })
                                  : "—"}
                              </span>
                            </div>
                            <div className="h-2 overflow-hidden rounded-full bg-border" role="img" aria-label={course.title ?? ""}>
                              <div
                                className="h-full rounded-full bg-accent-teal"
                                style={{ width: `${course.progress ? Math.min(100, Math.max(0, course.progress.percentage)) : 0}%` }}
                              />
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </CardContent>
                </Card>
              ))
            )}
          </section>

          <section aria-label={t("gradesTitle")} className="space-y-3">
            <h2 className="text-lg font-bold">{t("gradesTitle")}</h2>
            <DataTable
              columns={gradeColumns}
              rows={ov.grades.map((g) => ({ ...g, id: g.attempt_id }))}
              emptyText={t("noGrades")}
              searchPlaceholder={t("gradesSearch")}
            />
          </section>

          <section aria-label={t("attendanceTitle")} className="space-y-3">
            <h2 className="text-lg font-bold">{t("attendanceTitle")}</h2>
            <Card>
              <CardContent className="pt-4">
                {attendanceQ.isLoading ? (
                  <Skeleton className="h-20 w-full" />
                ) : myAttendance.length === 0 ? (
                  <p className="py-2 text-center text-sm text-muted-foreground">{t("noAttendance")}</p>
                ) : (
                  <ul className="divide-y divide-border">
                    {myAttendance.map((a) => (
                      <li key={`${a.session_id}-${a.joined_at}`} className="flex flex-wrap items-center gap-2 py-3 text-sm">
                        <Video className="h-4 w-4 text-accent-live" aria-hidden />
                        <span className="font-semibold">{a.session_title ?? a.session_id}</span>
                        <span className="text-muted-foreground">{fmt(a.scheduled_at ?? a.joined_at)}</span>
                        <span className="ms-auto text-muted-foreground">
                          {t("attendanceDuration")}: <b className="text-foreground" dir="ltr">{formatDuration(a.duration_seconds)}</b>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-2 text-xs text-muted-foreground">{t("attendanceNote")}</p>
              </CardContent>
            </Card>
          </section>

          <div className="grid items-start gap-4 lg:grid-cols-2">
            <AlertThresholdCard studentId={studentId} />
            <BuyCoursesCard
              studentId={studentId}
              enrolledCourseIds={new Set(ov.enrollments.map((e) => String(e.course_id ?? "")).filter(Boolean))}
            />
          </div>
        </>
      )}
    </div>
  );
}
