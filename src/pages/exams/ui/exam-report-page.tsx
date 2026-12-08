"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ArrowRight, BarChart3 } from "lucide-react";
import { Badge, Card, CardContent, Skeleton } from "@/src/shared/ui";
import { useSessionStore } from "@/src/shared/lib/store";
import { fetchExamResults } from "@/src/entities/exam";
import { formatDateTime } from "./exam-bits";
import { ErrorCard } from "./banks-tab";
import { DataTable, type DataColumn } from "@/src/widgets/data-table";
import type { ExamReport } from "@/src/entities/exam";

const BUCKETS = ["0_49", "50_64", "65_79", "80_89", "90_100"] as const;

export function ExamReportPage() {
  const params = useParams<{ id: string }>();
  const examId = params?.id ?? "";
  const t = useTranslations("exams");
  const tenantId = useSessionStore((s) => s.tenantId);
  const q = useQuery({
    queryKey: ["assessments", "exam-results", examId, tenantId],
    queryFn: () => fetchExamResults(examId),
    retry: false,
    enabled: !!examId,
  });
  const report = q.data?.report;

  return (
    <div className="space-y-6">
      <Link href="/app/exams" className="inline-flex items-center gap-1 text-sm font-semibold text-primary">
        <ArrowRight className="h-4 w-4 ltr:rotate-180" aria-hidden /> {t("reportPage.back")}
      </Link>
      <h1 className="flex items-center gap-2 text-2xl font-bold">
        <BarChart3 className="h-6 w-6 text-primary" aria-hidden /> {t("reportPage.title")}
        {report && <span className="text-base font-semibold text-muted-foreground">— {report.exam.title}</span>}
      </h1>

      {q.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-56 rounded-2xl" />
        </div>
      ) : q.isError || !report ? (
        <ErrorCard onRetry={() => q.refetch()} />
      ) : report.attempts_count === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">{t("reportPage.noAttempts")}</CardContent>
        </Card>
      ) : (
        <>
          <StatsCards report={report} />
          <DistributionCard report={report} />
          <StudentsTable report={report} />
          <QuestionAnalysis report={report} />
        </>
      )}
    </div>
  );
}

function StatsCards({ report }: { report: ExamReport }) {
  const t = useTranslations("exams");
  const pct = (v: number | null) => (v === null || v === undefined ? "—" : `${v}%`);
  const stats: { label: string; value: string }[] = [
    { label: t("reportPage.attempts"), value: String(report.attempts_count) },
    { label: t("reportPage.average"), value: pct(report.average_percentage) },
    { label: t("reportPage.highest"), value: pct(report.highest_percentage) },
    { label: t("reportPage.lowest"), value: pct(report.lowest_percentage) },
    { label: t("reportPage.graded"), value: String(report.graded_count) },
    { label: t("reportPage.pending"), value: String(report.pending_grading_count) },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
      {stats.map((s) => (
        <Card key={s.label}>
          <CardContent className="py-4 text-center">
            <p className="font-mono text-2xl font-bold tabular-nums" dir="ltr">{s.value}</p>
            <p className="mt-1 text-xs text-muted-foreground">{s.label}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

/** CSS bar chart for the score distribution (Recharts is not installed in this project — documented in the phase report). */
function DistributionCard({ report }: { report: ExamReport }) {
  const t = useTranslations("exams");
  const max = Math.max(1, ...BUCKETS.map((b) => report.distribution[b]));
  return (
    <Card>
      <CardContent className="space-y-3 py-5">
        <h2 className="font-bold">{t("reportPage.distribution")}</h2>
        <div className="space-y-2">
          {BUCKETS.map((b) => (
            <div key={b} className="flex items-center gap-3">
              <span className="w-16 shrink-0 text-xs font-semibold text-muted-foreground" dir="ltr">{b.replace("_", "–")}%</span>
              <div className="h-5 flex-1 overflow-hidden rounded-md bg-background">
                <div
                  className="h-full rounded-md bg-primary transition-all"
                  style={{ width: `${(report.distribution[b] / max) * 100}%` }}
                  role="img"
                  aria-label={`${b.replace("_", "–")}%: ${report.distribution[b]}`}
                />
              </div>
              <span className="w-8 shrink-0 text-sm font-bold tabular-nums">{report.distribution[b]}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function StudentsTable({ report }: { report: ExamReport }) {
  const t = useTranslations("exams");
  type Row = ExamReport["students"][number] & { id: string };
  const rows: Row[] = report.students.map((s) => ({ ...s, id: s.attempt_id }));
  const statusLabel = (s: Row) =>
    s.percentage === null
      ? t("reportPage.pendingGrade")
      : s.status === "expired" ? t("reportPage.statusExpired") : s.status === "graded" ? t("reportPage.statusGraded") : t("reportPage.statusSubmitted");
  const columns: DataColumn<Row>[] = [
    { key: "student", header: t("reportPage.colStudent"), render: (s) => <span className="font-semibold">{s.student_name ?? s.student_user_id}</span>, sortValue: (s) => s.student_name ?? "", searchValue: (s) => s.student_name ?? "" },
    { key: "score", header: t("reportPage.colScore"), render: (s) => (s.score === null ? "—" : `${s.score} / ${s.total_points ?? "—"}`), sortValue: (s) => s.score ?? -1 },
    { key: "pct", header: t("reportPage.colPercentage"), render: (s) => (s.percentage === null ? "—" : `${s.percentage}%`), sortValue: (s) => s.percentage ?? -1 },
    {
      key: "passed", header: t("reportPage.colPassed"),
      render: (s) =>
        s.passed === null ? (
          <Badge variant="outline">{statusLabel(s)}</Badge>
        ) : s.passed ? (
          <Badge variant="teal">{t("reportPage.passed")}</Badge>
        ) : (
          <Badge variant="live">{t("reportPage.failed")}</Badge>
        ),
      sortValue: (s) => (s.passed === null ? 0 : s.passed ? 2 : 1),
    },
    { key: "submitted", header: t("reportPage.colSubmitted"), render: (s) => formatDateTime(s.submitted_at), sortValue: (s) => s.submitted_at ?? "" },
  ];
  return (
    <section className="space-y-3">
      <h2 className="font-bold">{t("reportPage.studentsTitle")}</h2>
      <DataTable columns={columns} rows={rows} emptyText={t("reportPage.noAttempts")} searchPlaceholder={t("search")} />
    </section>
  );
}

function QuestionAnalysis({ report }: { report: ExamReport }) {
  const t = useTranslations("exams");
  return (
    <Card>
      <CardContent className="space-y-3 py-5">
        <h2 className="font-bold">{t("reportPage.questionAnalysis")}</h2>
        <div className="space-y-3">
          {report.question_analysis.map((qa, i) => (
            <div key={qa.question_id} className="space-y-1.5 rounded-xl border border-border px-3 py-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-muted-foreground">{i + 1}.</span>
                <p className="min-w-0 flex-1 truncate text-sm font-medium">{qa.body}</p>
                <span className="text-xs text-muted-foreground">
                  {t("reportPage.colAnswers")}: {qa.answers_count}
                  {qa.pending_count > 0 && <> · {t("reportPage.pendingGrade")}: {qa.pending_count}</>}
                </span>
                <span className="font-mono text-sm font-bold tabular-nums" dir="ltr">
                  {qa.correct_percentage === null ? "—" : `${qa.correct_percentage}%`}
                </span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-background">
                <div
                  className="h-full rounded-full bg-accent-teal transition-all"
                  style={{ width: `${qa.correct_percentage ?? 0}%` }}
                  role="img"
                  aria-label={`${t("reportPage.colCorrectPct")}: ${qa.correct_percentage ?? "—"}%`}
                />
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
