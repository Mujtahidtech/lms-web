"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ArrowRight, CalendarClock, ClipboardList, Eye, Play, RotateCcw, Timer } from "lucide-react";
import { Badge, Button, Card, CardContent, Skeleton } from "@/src/shared/ui";
import { useSessionStore } from "@/src/shared/lib/store";
import { fetchExam, fetchMyAttempts, type ExamAttempt } from "@/src/entities/exam";
import { examWindowState, formatDateTime } from "./exam-bits";
import { ErrorCard } from "./banks-tab";

export function StudentExamDetailPage() {
  const params = useParams<{ id: string }>();
  const examId = params?.id ?? "";
  const t = useTranslations("exams");
  const tenantId = useSessionStore((s) => s.tenantId);

  const examQ = useQuery({ queryKey: ["assessments", "exam", examId, tenantId], queryFn: () => fetchExam(examId), retry: false, enabled: !!examId });
  const attemptsQ = useQuery({
    queryKey: ["assessments", "my-attempts", examId, tenantId],
    queryFn: () => fetchMyAttempts(examId),
    retry: false,
    enabled: !!examId,
  });
  const exam = examQ.data?.exam;
  const attempts = attemptsQ.data?.attempts ?? [];
  const inProgress = attempts.find((a) => a.status === "in_progress");
  const finishedCount = attempts.filter((a) => a.status !== "in_progress").length;
  const canStart = exam ? examWindowState(exam) === "open" && !inProgress && finishedCount < exam.max_attempts : false;

  return (
    <div className="space-y-6">
      <Link href="/app/exams" className="inline-flex items-center gap-1 text-sm font-semibold text-primary">
        <ArrowRight className="h-4 w-4 ltr:rotate-180" aria-hidden /> {t("student.title")}
      </Link>

      {examQ.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-40 rounded-2xl" />
          <Skeleton className="h-32 rounded-2xl" />
        </div>
      ) : examQ.isError || !exam ? (
        <ErrorCard onRetry={() => examQ.refetch()} />
      ) : (
        <>
          <Card>
            <CardContent className="space-y-4 py-5">
              <div className="flex flex-wrap items-start gap-2">
                <h1 className="min-w-0 flex-1 text-2xl font-bold">{exam.title}</h1>
                {examWindowState(exam) === "open" ? (
                  <Badge variant="teal">{t("student.openNow")}</Badge>
                ) : examWindowState(exam) === "notYet" ? (
                  <Badge variant="outline">{t("student.notYet")}</Badge>
                ) : (
                  <Badge variant="live">{t("student.closed")}</Badge>
                )}
              </div>
              {exam.description && <p className="whitespace-pre-wrap text-sm text-muted-foreground">{exam.description}</p>}
              <ul className="grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
                <li className="flex items-center gap-2">
                  <Timer className="h-4 w-4" aria-hidden /> {t("student.duration")}: {exam.duration_minutes} {t("minutes")}
                </li>
                <li className="flex items-center gap-2">
                  <ClipboardList className="h-4 w-4" aria-hidden /> {exam.questions_count} {t("student.questions")} · {exam.total_points} {t("take.points")}
                </li>
                <li className="flex items-center gap-2">
                  <RotateCcw className="h-4 w-4" aria-hidden /> {t("student.usedAttempts", { used: finishedCount, max: exam.max_attempts })}
                </li>
                {exam.opens_at && (
                  <li className="flex items-center gap-2">
                    <CalendarClock className="h-4 w-4" aria-hidden /> {t("student.opensAt")}: {formatDateTime(exam.opens_at)}
                  </li>
                )}
                {exam.closes_at && (
                  <li className="flex items-center gap-2">
                    <CalendarClock className="h-4 w-4" aria-hidden /> {t("student.closesAt")}: {formatDateTime(exam.closes_at)}
                  </li>
                )}
              </ul>

              {inProgress ? (
                <Link href={`/app/exams/${exam.id}/take`}>
                  <Button variant="live" size="lg">
                    <Play className="h-5 w-5" aria-hidden /> {t("student.resume")}
                  </Button>
                </Link>
              ) : canStart ? (
                <Link href={`/app/exams/${exam.id}/take`}>
                  <Button size="lg">
                    <Play className="h-5 w-5" aria-hidden /> {finishedCount > 0 ? t("student.startNew") : t("student.start")}
                  </Button>
                </Link>
              ) : null}
            </CardContent>
          </Card>

          <section className="space-y-3">
            <h2 className="text-lg font-bold">{t("student.myAttempts")}</h2>
            {attemptsQ.isLoading ? (
              <Skeleton className="h-24 rounded-2xl" />
            ) : attemptsQ.isError ? (
              <ErrorCard onRetry={() => attemptsQ.refetch()} />
            ) : attempts.length === 0 ? (
              <Card>
                <CardContent className="py-6 text-center text-sm text-muted-foreground">{t("student.noAttempts")}</CardContent>
              </Card>
            ) : (
              <div className="space-y-2">
                {attempts.map((a, i) => <AttemptRow key={a.id} attempt={a} index={attempts.length - i} examId={exam.id} />)}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function AttemptRow({ attempt, index, examId }: { attempt: ExamAttempt; index: number; examId: string }) {
  const t = useTranslations("exams");
  const statusLabel =
    attempt.status === "in_progress" ? t("student.statusInProgress")
    : attempt.status === "expired" ? t("student.statusExpired")
    : attempt.status === "graded" ? t("student.statusGraded")
    : t("student.statusSubmitted");
  const result = attempt.result;
  return (
    <Card>
      <CardContent className="flex flex-wrap items-center gap-3 py-4">
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{t("student.attempt")} {index}</p>
          <p className="text-xs text-muted-foreground">{formatDateTime(attempt.started_at)}</p>
        </div>
        <Badge variant={attempt.status === "in_progress" ? "live" : attempt.status === "graded" ? "teal" : "outline"}>{statusLabel}</Badge>
        {result && attempt.status !== "in_progress" && (
          <span className="text-sm font-semibold">
            {result.score ?? "—"} / {result.total_points ?? "—"}
            {result.percentage !== null && <> · {result.percentage}%</>}
            {result.has_pending_essays && <span className="ms-1 text-xs font-normal text-accent-live">({t("result.pendingGrade")})</span>}
          </span>
        )}
        {attempt.status === "in_progress" ? (
          <Link href={`/app/exams/${examId}/take`}>
            <Button size="sm" variant="live"><Play className="h-3.5 w-3.5" aria-hidden /> {t("student.resume")}</Button>
          </Link>
        ) : (
          <Link href={`/app/exams/${examId}/take?attempt=${attempt.id}`}>
            <Button size="sm" variant="outline"><Eye className="h-3.5 w-3.5" aria-hidden /> {t("student.viewResult")}</Button>
          </Link>
        )}
      </CardContent>
    </Card>
  );
}
