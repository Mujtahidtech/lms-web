"use client";
import type { ReactNode } from "react";
import Link from "next/link";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { Banknote, BookOpen, CalendarClock, ClipboardList, GraduationCap, PenLine, PlayCircle, Users, Video } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Skeleton } from "@/src/shared/ui";
import { apiGet } from "@/src/shared/api";
import { useSessionStore } from "@/src/shared/lib/store";
import { useShell } from "@/src/widgets/app-shell";
import { fetchMembers } from "@/src/entities/tenant";
import { fetchPayoutReport, formatCents } from "@/src/entities/payment";
import { fetchMyCourses, type Enrollment } from "@/src/entities/course";
import { fetchCourses as fetchCourseList } from "@/src/entities/course";

type Session = { id: string; title: string; scheduled_at: string; duration_minutes: number; status: string; course_id: string | null };
type Exam = { id: string; title: string; status: string; opens_at: string | null; closes_at: string | null; duration_minutes?: number };
type GradingAttempt = { attempt: { id: string; exam_title: string | null; student_name: string | null; submitted_at: string | null } };
type Child = { student: { id: string; name: string; grade_level: string | null } };

function Section<T>({ q, empty, children }: { q: UseQueryResult<T>; empty: boolean; children: (data: T) => ReactNode }) {
  const t = useTranslations("dashboard");
  if (q.isLoading) return <div className="space-y-2"><Skeleton className="h-16 w-full" /><Skeleton className="h-16 w-full" /></div>;
  if (q.isError || !q.data) return <p className="text-sm text-muted-foreground">{t("cardError")}</p>;
  if (empty) return <p className="text-sm text-muted-foreground">{t("empty")}</p>;
  return <>{children(q.data)}</>;
}

function fmtDate(iso: string, locale: string) {
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Cairo" }).format(new Date(iso));
}
function isToday(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const fmt = (x: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" }).format(x);
  return fmt(d) === fmt(now);
}

function ProgressBar({ value }: { value: number }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-border" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-accent-teal" style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

function StudentDashboard() {
  const t = useTranslations("dashboard");
  const locale = useLocale();
  const tenantId = useSessionStore((s) => s.tenantId);
  const coursesQ = useQuery({ queryKey: ["academics", "my-courses", tenantId], queryFn: fetchMyCourses, retry: false });
  const sessionsQ = useQuery({
    queryKey: ["live", "sessions", tenantId],
    queryFn: () => apiGet<{ sessions: Session[] }>("/live/sessions"),
    retry: false,
  });
  const examsQ = useQuery({
    queryKey: ["assessments", "exams", tenantId],
    queryFn: () => apiGet<{ exams: Exam[] }>("/assessments/exams"),
    retry: false,
  });

  const enrollments: Enrollment[] = coursesQ.data?.enrollments ?? [];
  const cont = [...enrollments].filter((e) => (e.progress?.percentage ?? 0) < 100).sort((a, b) => (b.progress?.percentage ?? 0) - (a.progress?.percentage ?? 0))[0];
  const upcomingSessions = (sessionsQ.data?.sessions ?? []).filter((s) => new Date(s.scheduled_at) >= new Date()).slice(0, 3);
  const upcomingExams = (examsQ.data?.exams ?? []).filter((e) => e.status === "published" && (!e.closes_at || new Date(e.closes_at) >= new Date())).slice(0, 4);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><PlayCircle className="h-5 w-5 text-primary" aria-hidden />{t("continueTitle")}</CardTitle></CardHeader>
        <CardContent>
          <Section q={coursesQ} empty={!cont}>
            {() => cont && (
              <div className="space-y-3">
                <p className="font-semibold">{cont.course?.title ?? "—"}</p>
                <ProgressBar value={cont.progress?.percentage ?? 0} />
                <p className="text-sm text-muted-foreground">
                  {t("progressLine", { done: cont.progress?.completed_lessons ?? 0, total: cont.progress?.total_lessons ?? 0, pct: Math.round(cont.progress?.percentage ?? 0) })}
                </p>
                <Link href="/app/courses"><Button size="sm">{t("continueCta")}</Button></Link>
              </div>
            )}
          </Section>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Video className="h-5 w-5 text-accent-live" aria-hidden />{t("nextLive")}</CardTitle></CardHeader>
        <CardContent>
          <Section q={sessionsQ} empty={upcomingSessions.length === 0}>
            {() => (
              <ul className="space-y-3">
                {upcomingSessions.map((s) => (
                  <li key={s.id} className="flex items-center gap-3">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{s.title}</span>
                      <span className="block text-xs text-muted-foreground">{fmtDate(s.scheduled_at, locale)} · {s.duration_minutes} {t("minutes")}</span>
                    </span>
                    <Link href="/app/live" className="ms-auto"><Button size="sm" variant="live">{t("joinLive")}</Button></Link>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><ClipboardList className="h-5 w-5 text-primary" aria-hidden />{t("upcomingExams")}</CardTitle></CardHeader>
        <CardContent>
          <Section q={examsQ} empty={upcomingExams.length === 0}>
            {() => (
              <ul className="divide-y divide-border">
                {upcomingExams.map((e) => (
                  <li key={e.id} className="flex items-center gap-3 py-2.5">
                    <span className="font-semibold">{e.title}</span>
                    {e.closes_at && <span className="ms-auto text-xs text-muted-foreground">{t("closesAt")}: {fmtDate(e.closes_at, locale)}</span>}
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><BookOpen className="h-5 w-5 text-primary" aria-hidden />{t("myCourses")}</CardTitle></CardHeader>
        <CardContent>
          <Section q={coursesQ} empty={enrollments.length === 0}>
            {() => (
              <ul className="space-y-4">
                {enrollments.slice(0, 4).map((e) => (
                  <li key={e.id} className="space-y-1.5">
                    <span className="flex items-center gap-2">
                      <span className="font-semibold">{e.course?.title ?? "—"}</span>
                      <span className="ms-auto text-xs text-muted-foreground">{Math.round(e.progress?.percentage ?? 0)}%</span>
                    </span>
                    <ProgressBar value={e.progress?.percentage ?? 0} />
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </CardContent>
      </Card>
    </div>
  );
}

function TeacherDashboard() {
  const t = useTranslations("dashboard");
  const locale = useLocale();
  const tenantId = useSessionStore((s) => s.tenantId);
  const sessionsQ = useQuery({ queryKey: ["live", "sessions", tenantId], queryFn: () => apiGet<{ sessions: Session[] }>("/live/sessions"), retry: false });
  const gradingQ = useQuery({ queryKey: ["assessments", "grading-queue", tenantId], queryFn: () => apiGet<{ queue: GradingAttempt[] }>("/assessments/grading/queue"), retry: false });
  const coursesQ = useQuery({ queryKey: ["academics", "courses", tenantId], queryFn: fetchCourseList, retry: false });

  const todaySessions = (sessionsQ.data?.sessions ?? []).filter((s) => isToday(s.scheduled_at));
  const grading = gradingQ.data?.queue ?? [];
  const courses = coursesQ.data?.courses ?? [];

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><CalendarClock className="h-5 w-5 text-accent-live" aria-hidden />{t("todaySchedule")}</CardTitle>
        </CardHeader>
        <CardContent>
          <Section q={sessionsQ} empty={todaySessions.length === 0}>
            {() => (
              <ul className="space-y-3">
                {todaySessions.map((s) => (
                  <li key={s.id} className="flex items-center gap-3">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{s.title}</span>
                      <span className="block text-xs text-muted-foreground">{fmtDate(s.scheduled_at, locale)}</span>
                    </span>
                    <Badge variant={s.status === "live" ? "live" : "outline"} className="ms-auto">{t(`sessionStatus.${s.status}`)}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Section>
          <Link href="/app/live"><Button variant="live" className="mt-4">{t("startLive")}</Button></Link>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <PenLine className="h-5 w-5 text-primary" aria-hidden />{t("gradingPending")}
            {gradingQ.data && <Badge variant="primary">{grading.length}</Badge>}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Section q={gradingQ} empty={grading.length === 0}>
            {() => (
              <ul className="divide-y divide-border">
                {grading.slice(0, 4).map((g) => (
                  <li key={g.attempt.id} className="flex items-center gap-3 py-2.5">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{g.attempt.exam_title ?? "—"}</span>
                      <span className="block text-xs text-muted-foreground">{g.attempt.student_name ?? ""}</span>
                    </span>
                    {g.attempt.submitted_at && <span className="ms-auto text-xs text-muted-foreground">{fmtDate(g.attempt.submitted_at, locale)}</span>}
                  </li>
                ))}
              </ul>
            )}
          </Section>
          <Link href="/app/exams"><Button variant="outline" className="mt-4">{t("goToExams")}</Button></Link>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader><CardTitle className="flex items-center gap-2"><BookOpen className="h-5 w-5 text-primary" aria-hidden />{t("myCourses")}</CardTitle></CardHeader>
        <CardContent>
          <Section q={coursesQ} empty={courses.length === 0}>
            {() => (
              <ul className="grid gap-3 sm:grid-cols-2">
                {courses.slice(0, 6).map((c) => (
                  <li key={c.id} className="rounded-lg border border-border px-4 py-3">
                    <span className="font-semibold">{c.title}</span>
                    {c.status && <Badge variant="outline" className="ms-2">{String(c.status)}</Badge>}
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({ icon, label, value }: { icon: ReactNode; label: string; value: ReactNode }) {
  return (
    <Card>
      <CardContent className="flex items-center gap-4 py-5">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">{icon}</span>
        <span>
          <span className="block text-2xl font-bold leading-none">{value}</span>
          <span className="mt-1 block text-sm text-muted-foreground">{label}</span>
        </span>
      </CardContent>
    </Card>
  );
}

function ManagerDashboard() {
  const t = useTranslations("dashboard");
  const tenantId = useSessionStore((s) => s.tenantId);
  const membersQ = useQuery({ queryKey: ["tenancy", "members", tenantId], queryFn: fetchMembers, retry: false });
  const coursesQ = useQuery({ queryKey: ["academics", "courses", tenantId], queryFn: fetchCourseList, retry: false });
  const sessionsQ = useQuery({ queryKey: ["live", "sessions", tenantId], queryFn: () => apiGet<{ sessions: Session[] }>("/live/sessions"), retry: false });
  const subQ = useQuery({
    queryKey: ["billing", "subscription", tenantId],
    queryFn: () => apiGet<{ subscription: { status: string; ends_at: string | null; trial_ends_at: string | null } | null }>("/billing/subscription"),
    retry: false,
  });
  // Real collected revenue: GET /billing/payouts/report with no period = all
  // paid payments on this tenant (requires billing.manage; "—" when denied).
  const revenueQ = useQuery({
    queryKey: ["billing", "payout-report", tenantId, "", ""],
    queryFn: () => fetchPayoutReport(),
    retry: false,
  });
  const locale = useLocale();

  const students = (membersQ.data?.members ?? []).filter((m) => m.role === "student").length;
  const teachers = (membersQ.data?.members ?? []).filter((m) => ["teacher", "manager", "assistant", "independent"].includes(m.role)).length;
  const todayLives = (sessionsQ.data?.sessions ?? []).filter((s) => isToday(s.scheduled_at)).length;
  const sub = subQ.data?.subscription;

  const stat = (q: UseQueryResult<unknown>, v: number) => (q.isLoading ? "…" : q.isError ? "—" : v);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard icon={<GraduationCap className="h-6 w-6" aria-hidden />} label={t("statStudents")} value={stat(membersQ, students)} />
        <StatCard icon={<Users className="h-6 w-6" aria-hidden />} label={t("statTeachers")} value={stat(membersQ, teachers)} />
        <StatCard icon={<BookOpen className="h-6 w-6" aria-hidden />} label={t("statCourses")} value={stat(coursesQ, coursesQ.data?.courses.length ?? 0)} />
        <StatCard icon={<Video className="h-6 w-6" aria-hidden />} label={t("statLivesToday")} value={stat(sessionsQ, todayLives)} />
        <StatCard
          icon={<Banknote className="h-6 w-6" aria-hidden />}
          label={t("statRevenue")}
          value={revenueQ.isLoading ? "…" : revenueQ.isError || !revenueQ.data ? "—" : `${formatCents(revenueQ.data.report.collected_cents)} ${t("currencyUnit")}`}
        />
      </div>

      <Card>
        <CardHeader><CardTitle>{t("subscriptionTitle")}</CardTitle></CardHeader>
        <CardContent>
          {subQ.isLoading ? <Skeleton className="h-16 w-full" /> : subQ.isError ? (
            <p className="text-sm text-muted-foreground">{t("cardError")}</p>
          ) : !sub ? (
            <p className="text-sm text-muted-foreground">{t("noSubscription")}</p>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <Badge variant={sub.status === "active" || sub.status === "trialing" ? "teal" : "live"}>{t(`subStatus.${sub.status}`)}</Badge>
              {sub.trial_ends_at && <span className="text-sm text-muted-foreground">{t("trialEnds")}: {fmtDate(sub.trial_ends_at, locale)}</span>}
              {sub.ends_at && <span className="text-sm text-muted-foreground">{t("subEnds")}: {fmtDate(sub.ends_at, locale)}</span>}
              <Link href="/app/billing" className="ms-auto"><Button variant="outline" size="sm">{t("manageBilling")}</Button></Link>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function ChildCard({ child }: { child: Child }) {
  const t = useTranslations("dashboard");
  const q = useQuery({
    queryKey: ["guardians", "child-overview", child.student.id],
    queryFn: () => apiGet<{ overall_percentage: number | null; grade_summary?: { overall_percentage: number | null } }>(`/guardians/children/${child.student.id}/overview`),
    retry: false,
  });
  const pct = q.data?.grade_summary?.overall_percentage ?? q.data?.overall_percentage ?? null;
  return (
    <Card>
      <CardContent className="space-y-3 py-5">
        <p className="flex items-center gap-2 font-bold">
          <GraduationCap className="h-5 w-5 text-primary" aria-hidden /> {child.student.name}
        </p>
        {child.student.grade_level && <p className="text-sm text-muted-foreground">{t("gradeLevel")}: {child.student.grade_level}</p>}
        {q.isLoading ? <Skeleton className="h-2 w-full" /> : pct !== null && pct !== undefined ? (
          <>
            <ProgressBar value={pct} />
            <p className="text-sm text-muted-foreground">{t("overallProgress")}: {Math.round(pct)}%</p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">{t("overallProgress")}: —</p>
        )}
      </CardContent>
    </Card>
  );
}

function GuardianDashboard() {
  const t = useTranslations("dashboard");
  const q = useQuery({ queryKey: ["guardians", "children"], queryFn: () => apiGet<{ children: Child[] }>("/guardians/children"), retry: false });
  if (q.isLoading) return <div className="grid gap-4 sm:grid-cols-2"><Skeleton className="h-36" /><Skeleton className="h-36" /></div>;
  if (q.isError) return <Card className="py-8 text-center"><p className="text-muted-foreground">{t("cardError")}</p></Card>;
  const children = q.data?.children ?? [];
  if (children.length === 0) return <Card className="py-8 text-center"><p className="text-muted-foreground">{t("noChildren")}</p></Card>;
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold">{t("myChildren")}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {children.map((c) => <ChildCard key={c.student.id} child={c} />)}
      </div>
    </div>
  );
}

export function DashboardPage() {
  const t = useTranslations("dashboard");
  const { user, memberships, role, isManager, isStudent } = useShell();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">{t("welcome")}، {user.name}</h1>
        <p className="mt-1 text-muted-foreground">{t("subtitle")}</p>
      </div>
      {memberships.length === 0 ? (
        <GuardianDashboard />
      ) : isStudent ? (
        <StudentDashboard />
      ) : isManager ? (
        <ManagerDashboard />
      ) : (
        <TeacherDashboard />
      )}
    </div>
  );
}
