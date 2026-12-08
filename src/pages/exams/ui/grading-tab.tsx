"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { CheckCircle2, ClipboardCheck } from "lucide-react";
import { Badge, Button, Card, CardContent, Input, Label } from "@/src/shared/ui";
import { useSessionStore } from "@/src/shared/lib/store";
import { fetchGradingQueue, gradeEssayAnswer, type GradingQueueItem } from "@/src/entities/exam";
import { formatDateTime, textareaCls } from "./exam-bits";
import { BanksLoading, ErrorCard } from "./banks-tab";

export function GradingTab() {
  const t = useTranslations("exams");
  const tenantId = useSessionStore((s) => s.tenantId);
  const q = useQuery({ queryKey: ["assessments", "grading-queue", tenantId], queryFn: fetchGradingQueue, retry: false });
  const queue = q.data?.queue ?? [];

  return (
    <div className="space-y-4">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <ClipboardCheck className="h-5 w-5 text-primary" aria-hidden /> {t("grading.title")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("grading.subtitle")}</p>
      </div>

      {q.isLoading ? (
        <BanksLoading />
      ) : q.isError ? (
        <ErrorCard onRetry={() => q.refetch()} />
      ) : queue.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-accent-teal" aria-hidden />
            <p className="mt-3 text-sm text-muted-foreground">{t("grading.empty")}</p>
          </CardContent>
        </Card>
      ) : (
        queue.map((item) => <GradingItem key={item.attempt.id} item={item} />)
      )}
    </div>
  );
}

function GradingItem({ item }: { item: GradingQueueItem }) {
  const t = useTranslations("exams");
  const a = item.attempt;
  return (
    <Card>
      <CardContent className="space-y-4 py-5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-0">
            <p className="font-bold">{a.student_name ?? a.student_user_id}</p>
            <p className="text-xs text-muted-foreground">
              {t("grading.exam")}: {a.exam_title ?? "—"} · {t("grading.submittedAt")}: {formatDateTime(a.submitted_at)}
            </p>
          </div>
          <div className="ms-auto flex flex-wrap items-center gap-2">
            <Badge variant="live">{item.pending_answers.length} {t("grading.pendingCount")}</Badge>
            <Badge variant="outline">
              {t("grading.scoreSoFar")}: {a.score_so_far ?? 0} / {a.total_points ?? "—"}
            </Badge>
          </div>
        </div>
        <div className="space-y-3">
          {item.pending_answers.map((ans) => (
            <GradeAnswerForm key={ans.id} attemptId={a.id} answer={ans} />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function GradeAnswerForm({ attemptId, answer }: { attemptId: string; answer: GradingQueueItem["pending_answers"][number] }) {
  const t = useTranslations("exams");
  const tc = useTranslations("common");
  const qc = useQueryClient();
  const [points, setPoints] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const max = answer.max_points ?? 0;

  const mut = useMutation({
    mutationFn: () => gradeEssayAnswer(attemptId, answer.id, { points_awarded: Number(points), note: note.trim() || null }),
    onSuccess: (res) => {
      setDone(true);
      setError(null);
      // If that was the last pending essay, the queue item disappears on refetch.
      qc.invalidateQueries({ queryKey: ["assessments", "grading-queue"] });
      if (res.attempt?.result && !res.attempt.result.has_pending_essays) {
        // final grade reached — nothing else to do here, queue refetch reflects it
      }
    },
    onError: (e: { message?: string }) => setError(e?.message ?? tc("serverError")),
  });

  if (done) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-accent-teal/50 bg-accent-teal/10 px-4 py-3 text-sm">
        <CheckCircle2 className="h-4 w-4 text-accent-teal" aria-hidden /> {t("grading.graded")}
      </div>
    );
  }

  const valid = points !== "" && !Number.isNaN(Number(points)) && Number(points) >= 0 && Number(points) <= max;

  return (
    <div className="space-y-3 rounded-xl border border-border bg-background p-4">
      <p className="text-sm font-semibold">
        {t("grading.question")}: <span className="font-normal">{answer.question_body ?? "—"}</span>
      </p>
      <div className="rounded-lg bg-surface p-3">
        <p className="text-xs font-semibold text-muted-foreground">{t("grading.studentAnswer")}</p>
        {answer.essay_text ? (
          <p className="mt-1 whitespace-pre-wrap text-sm">{answer.essay_text}</p>
        ) : (
          <p className="mt-1 text-sm text-muted-foreground">{t("grading.noAnswer")}</p>
        )}
        {answer.image_url && (
          <a href={answer.image_url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm font-semibold text-primary underline">
            {t("grading.answerImage")}
          </a>
        )}
      </div>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => { e.preventDefault(); if (valid) mut.mutate(); }}
      >
        <div className="space-y-1">
          <Label htmlFor={`grade-points-${answer.id}`}>{t("grading.pointsAwarded")} ({t("grading.ofMax")} {max})</Label>
          <Input
            id={`grade-points-${answer.id}`}
            type="number" min={0} max={max} step="0.5"
            value={points} onChange={(e) => setPoints(e.target.value)} className="w-32" required
          />
        </div>
        <div className="min-w-52 flex-1 space-y-1">
          <Label htmlFor={`grade-note-${answer.id}`}>{t("grading.note")}</Label>
          <textarea
            id={`grade-note-${answer.id}`} rows={1} value={note} onChange={(e) => setNote(e.target.value)} className={textareaCls}
          />
        </div>
        <Button type="submit" disabled={!valid || mut.isPending}>{t("grading.gradeButton")}</Button>
      </form>
      {error && <p role="alert" className="text-sm text-accent-live">{error}</p>}
    </div>
  );
}
