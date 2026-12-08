"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { CalendarClock, ClipboardList, Eye, Timer } from "lucide-react";
import { Badge, Button, Card, CardContent, Skeleton } from "@/src/shared/ui";
import { useSessionStore } from "@/src/shared/lib/store";
import { fetchExams, type Exam } from "@/src/entities/exam";
import { examWindowState, formatDateTime } from "./exam-bits";
import { ErrorCard } from "./banks-tab";

export function StudentExams() {
  const t = useTranslations("exams");
  const tenantId = useSessionStore((s) => s.tenantId);
  const q = useQuery({ queryKey: ["assessments", "exams", tenantId], queryFn: fetchExams, retry: false });
  const exams = q.data?.exams ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t("student.title")}</h1>
        <p className="text-sm text-muted-foreground">{t("student.subtitle")}</p>
      </div>

      {q.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-44 rounded-2xl" />)}
        </div>
      ) : q.isError ? (
        <ErrorCard onRetry={() => q.refetch()} />
      ) : exams.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center">
            <ClipboardList className="mx-auto h-10 w-10 text-muted-foreground" aria-hidden />
            <p className="mt-3 text-sm text-muted-foreground">{t("student.empty")}</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {exams.map((exam) => <StudentExamCard key={exam.id} exam={exam} />)}
        </div>
      )}
    </div>
  );
}

function StudentExamCard({ exam }: { exam: Exam }) {
  const t = useTranslations("exams");
  const win = examWindowState(exam);
  return (
    <Card>
      <CardContent className="flex h-full flex-col gap-3 py-5">
        <div className="flex items-start gap-2">
          <h2 className="min-w-0 flex-1 font-bold">{exam.title}</h2>
          {win === "open" ? (
            <Badge variant="teal">{t("student.openNow")}</Badge>
          ) : win === "notYet" ? (
            <Badge variant="outline">{t("student.notYet")}</Badge>
          ) : (
            <Badge variant="live">{t("student.closed")}</Badge>
          )}
        </div>
        {exam.description && <p className="line-clamp-2 text-sm text-muted-foreground">{exam.description}</p>}
        <ul className="space-y-1 text-sm text-muted-foreground">
          <li className="flex items-center gap-2">
            <Timer className="h-4 w-4" aria-hidden /> {t("student.duration")}: {exam.duration_minutes} {t("minutes")}
          </li>
          <li className="flex items-center gap-2">
            <ClipboardList className="h-4 w-4" aria-hidden /> {exam.questions_count} {t("student.questions")} · {t("student.attemptsAllowed")}: {exam.max_attempts}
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
        <Link href={`/app/exams/${exam.id}`} className="mt-auto">
          <Button variant="outline" className="w-full">
            <Eye className="h-4 w-4" aria-hidden /> {t("student.view")}
          </Button>
        </Link>
      </CardContent>
    </Card>
  );
}
