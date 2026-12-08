"use client";
import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { BookOpen, Pencil, PlayCircle, Plus } from "lucide-react";
import { Button, Card, CardContent, Skeleton } from "@/src/shared/ui";
import { useSessionStore } from "@/src/shared/lib/store";
import { useShell } from "@/src/widgets/app-shell";
import { DataTable, type DataColumn } from "@/src/widgets/data-table";
import { fetchCourses, fetchMyCourses, type Course, type Enrollment } from "@/src/entities/course";
import { CourseStatusBadge, PriceText, ProgressBar } from "./course-bits";
import { RedeemCodeForm } from "./redeem-code-form";
import { BuyCourseButton } from "@/src/features/pay-order";

export function CoursesPage() {
  const { isStaff } = useShell();
  return isStaff ? <StaffCourses /> : <StudentCourses />;
}

// --- Staff: management list (GET /academics/courses) -------------------------
function StaffCourses() {
  const t = useTranslations("courses");
  const tenantId = useSessionStore((s) => s.tenantId);
  const [statusFilter, setStatusFilter] = useState("all");

  const q = useQuery({ queryKey: ["academics", "courses", tenantId], queryFn: fetchCourses, retry: false });
  const rows = (q.data?.courses ?? []).filter((c) => statusFilter === "all" || c.status === statusFilter);

  const columns: DataColumn<Course>[] = [
    {
      key: "title", header: t("colTitle"), sortValue: (c) => c.title, searchValue: (c) => `${c.title} ${c.subject ?? ""}`,
      render: (c) => (
        <span>
          <span className="font-semibold">{c.title}</span>
          {c.description && <span className="block max-w-md truncate text-xs font-normal text-muted-foreground">{c.description}</span>}
        </span>
      ),
    },
    { key: "subject", header: t("colSubject"), render: (c) => [c.subject, c.grade_level].filter(Boolean).join(" — ") || "—", searchValue: (c) => c.grade_level ?? "" },
    { key: "status", header: t("colStatus"), render: (c) => <CourseStatusBadge status={c.status} />, sortValue: (c) => c.status },
    { key: "price", header: t("colPrice"), render: (c) => <PriceText course={c} />, sortValue: (c) => c.price_cents },
    {
      key: "actions", header: t("colActions"),
      render: (c) => (
        <Link href={`/app/courses/${c.id}`}>
          <Button size="sm" variant="outline">
            <Pencil className="h-3.5 w-3.5" aria-hidden /> {t("edit")}
          </Button>
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t("title")}</h1>
          <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>
        <div className="ms-auto flex flex-wrap items-center gap-2">
          <label htmlFor="course-status-filter" className="sr-only">{t("colStatus")}</label>
          <select
            id="course-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="min-h-10 rounded-lg border border-border bg-surface px-3 text-sm"
          >
            <option value="all">{t("allStatuses")}</option>
            <option value="draft">{t("status.draft")}</option>
            <option value="published">{t("status.published")}</option>
            <option value="archived">{t("status.archived")}</option>
          </select>
          <Link href="/app/courses/new">
            <Button>
              <Plus className="h-4 w-4" aria-hidden /> {t("create")}
            </Button>
          </Link>
        </div>
      </div>

      <DataTable columns={columns} rows={rows} loading={q.isLoading} error={q.isError} onRetry={() => q.refetch()} emptyText={t("empty")} searchPlaceholder={t("search")} />
    </div>
  );
}

// --- Student: my courses (GET /academics/my-courses) + redeem ----------------
function StudentCourses() {
  const t = useTranslations("courses");
  const tc = useTranslations("common");
  const tenantId = useSessionStore((s) => s.tenantId);

  const q = useQuery({ queryKey: ["academics", "my-courses", tenantId], queryFn: fetchMyCourses, retry: false });
  const enrollments = q.data?.enrollments ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t("my.title")}</h1>
        <p className="text-sm text-muted-foreground">{t("my.subtitle")}</p>
      </div>

      {q.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-44 rounded-2xl" />)}
        </div>
      ) : q.isError ? (
        <Card>
          <CardContent className="space-y-3 py-6 text-center">
            <p className="text-sm text-muted-foreground">{tc("connectionError")}</p>
            <Button variant="outline" onClick={() => q.refetch()}>{tc("tryAgain")}</Button>
          </CardContent>
        </Card>
      ) : enrollments.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center">
            <BookOpen className="mx-auto h-10 w-10 text-muted-foreground" aria-hidden />
            <p className="mt-3 text-sm text-muted-foreground">{t("my.empty")}</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {enrollments.map((e) => (
            <StudentCourseCard key={e.id} enrollment={e} />
          ))}
        </div>
      )}

      <CatalogSection enrolledIds={new Set(enrollments.map((e) => e.course_id))} />

      <RedeemCodeForm />
    </div>
  );
}

/** Published catalog of the current tenant (GET /academics/courses returns
 *  published-only for students): courses the student is NOT enrolled in yet.
 *  Paid ones carry a real purchase button (creates a billing order); free
 *  ones link into the learn page. */
function CatalogSection({ enrolledIds }: { enrolledIds: Set<string> }) {
  const t = useTranslations("courses");
  const tenantId = useSessionStore((s) => s.tenantId);
  const q = useQuery({ queryKey: ["academics", "courses", tenantId], queryFn: fetchCourses, retry: false });
  const catalog = (q.data?.courses ?? []).filter((c) => c.status === "published" && !enrolledIds.has(c.id));
  if (q.isLoading || catalog.length === 0) return null;
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-bold">{t("catalog.title")}</h2>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {catalog.map((course) => (
          <Card key={course.id} className="flex flex-col">
            <CardContent className="flex flex-1 flex-col gap-3 py-5">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-bold leading-snug">{course.title}</h3>
                <CourseStatusBadge status={course.status} />
              </div>
              {(course.subject || course.grade_level) && (
                <p className="text-sm text-muted-foreground">{[course.subject, course.grade_level].filter(Boolean).join(" — ")}</p>
              )}
              <div className="mt-auto space-y-2 pt-1">
                <PriceText course={course} />
                {course.price_cents > 0 ? (
                  <BuyCourseButton course={course} />
                ) : (
                  <Link href={`/app/courses/${course.id}/learn`} className="block">
                    <Button className="w-full" variant="outline">
                      <PlayCircle className="h-4 w-4" aria-hidden /> {t("my.continue")}
                    </Button>
                  </Link>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}

function StudentCourseCard({ enrollment }: { enrollment: Enrollment }) {
  const t = useTranslations("courses");
  const course = enrollment.course;
  if (!course) return null;
  const progress = enrollment.progress ?? { total_lessons: 0, completed_lessons: 0, percentage: 0 };
  return (
    <Card className="flex flex-col">
      <CardContent className="flex flex-1 flex-col gap-3 py-5">
        <div className="flex items-start justify-between gap-2">
          <h2 className="font-bold leading-snug">{course.title}</h2>
          <CourseStatusBadge status={course.status} />
        </div>
        {(course.subject || course.grade_level) && (
          <p className="text-sm text-muted-foreground">{[course.subject, course.grade_level].filter(Boolean).join(" — ")}</p>
        )}
        <div className="mt-auto space-y-2">
          <ProgressBar percentage={progress.percentage} />
          <p className="text-xs text-muted-foreground">
            {t("my.progressLine", { done: progress.completed_lessons, total: progress.total_lessons })} — {Math.round(progress.percentage)}%
          </p>
          {enrollment.expires_at && (
            <p className="text-xs text-muted-foreground">
              {t("my.expiresAt", { date: new Date(enrollment.expires_at).toLocaleDateString("ar-EG") })}
            </p>
          )}
          <Link href={`/app/courses/${course.id}/learn`} className="block pt-1">
            <Button className="w-full">
              <PlayCircle className="h-4 w-4" aria-hidden /> {t("my.continue")}
            </Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
