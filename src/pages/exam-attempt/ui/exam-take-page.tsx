"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import {
  AlarmClock, ArrowLeft, ArrowRight, CheckCircle2, CloudUpload, Eye, Flag, Loader2, Play, XCircle,
} from "lucide-react";
import { Badge, Button, Card, CardContent, Input, Label, Modal, Skeleton } from "@/src/shared/ui";
import { useSessionStore } from "@/src/shared/lib/store";
import { cn } from "@/src/shared/lib/utils";
import {
  autosaveAnswers, fetchAttempt, fetchAttemptResult, fetchExam, fetchMyAttempts, startAttempt, submitAttempt,
  type AnswerDraft, type ExamAttempt, type AttemptQuestion,
} from "@/src/entities/exam";
import type { ApiError } from "@/src/shared/api";
import { formatCountdown, isTimeDanger, remainingSecondsMs, serverClockOffsetMs } from "@/src/features/take-exam/model/timer";

type Phase = "boot" | "start" | "run" | "result";
type DraftMap = Record<string, { selected_option_id: string | null; selected_boolean: boolean | null; essay_text: string; image_url: string }>;
type SaveState = "idle" | "saving" | "saved" | "error";

const START_ERROR_CODES = ["EXAM_NOT_PUBLISHED", "EXAM_NOT_OPEN_YET", "EXAM_CLOSED", "MAX_ATTEMPTS_REACHED", "NOT_ENROLLED"] as const;

export function ExamTakePage() {
  const params = useParams<{ id: string }>();
  const examId = params?.id ?? "";
  const search = useSearchParams();
  const resultAttemptId = search?.get("attempt") ?? null;
  const t = useTranslations("exams");
  const tc = useTranslations("common");
  const tenantId = useSessionStore((s) => s.tenantId);

  const [phase, setPhase] = useState<Phase>("boot");
  const [attempt, setAttempt] = useState<ExamAttempt | null>(null);
  const [startError, setStartError] = useState<string | null>(null);
  const [expiredNotice, setExpiredNotice] = useState(false);

  const examQ = useQuery({ queryKey: ["assessments", "exam", examId, tenantId], queryFn: () => fetchExam(examId), retry: false, enabled: !!examId });
  const attemptsQ = useQuery({
    queryKey: ["assessments", "my-attempts", examId, tenantId],
    queryFn: () => fetchMyAttempts(examId),
    retry: false,
    enabled: !!examId && !resultAttemptId,
  });

  const bootResult = useCallback(async () => {
    if (!resultAttemptId) return;
    try {
      const res = await fetchAttemptResult(resultAttemptId);
      setAttempt(res.attempt);
      setPhase("result");
    } catch {
      try {
        const res = await fetchAttempt(resultAttemptId);
        setAttempt(res.attempt);
        setPhase(res.attempt.status === "in_progress" ? "run" : "result");
      } catch {
        setPhase("start");
      }
    }
  }, [resultAttemptId]);

  useEffect(() => {
    if (resultAttemptId && phase === "boot") void bootResult();
  }, [resultAttemptId, phase, bootResult]);

  useEffect(() => {
    if (resultAttemptId || phase !== "boot" || !attemptsQ.data) return;
    const inProgress = attemptsQ.data.attempts.find((a) => a.status === "in_progress");
    if (inProgress) {
      // Resume: refetch the attempt so answers + remaining server time are fresh.
      fetchAttempt(inProgress.id)
        .then((res) => { setAttempt(res.attempt); setPhase("run"); })
        .catch(() => setPhase("start"));
    } else {
      setPhase("start");
    }
  }, [attemptsQ.data, phase, resultAttemptId]);

  const startMut = useMutation({
    mutationFn: () => startAttempt(examId),
    onSuccess: (res) => { setAttempt(res.attempt); setStartError(null); setPhase("run"); },
    onError: (e: ApiError) => {
      const code = START_ERROR_CODES.find((c) => c === e.code);
      setStartError(code ? t(`student.errors.${code}`) : (e.message ?? t("take.startError")));
    },
  });

  const finishWith = useCallback((att: ExamAttempt, expired: boolean) => {
    setAttempt(att);
    setExpiredNotice(expired);
    setPhase("result");
  }, []);

  if (phase === "boot" || examQ.isLoading || (!resultAttemptId && attemptsQ.isLoading)) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-56 rounded-xl" />
        <Skeleton className="h-72 rounded-2xl" />
        <p className="text-center text-sm text-muted-foreground">{t("take.loadingAttempt")}</p>
      </div>
    );
  }

  if (phase === "result" && attempt) {
    return <ResultView attempt={attempt} examTitle={examQ.data?.exam.title ?? ""} expiredNotice={expiredNotice} />;
  }

  if (phase === "run" && attempt) {
    return (
      <AttemptRunner
        key={attempt.id}
        attempt={attempt}
        examTitle={examQ.data?.exam.title ?? ""}
        onFinished={finishWith}
      />
    );
  }

  // Start screen
  const exam = examQ.data?.exam;
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href={`/app/exams/${examId}`} className="inline-flex items-center gap-1 text-sm font-semibold text-primary">
        <ArrowRight className="h-4 w-4 ltr:rotate-180" aria-hidden /> {t("student.detailTitle")}
      </Link>
      <Card>
        <CardContent className="space-y-4 py-6 text-center">
          <AlarmClock className="mx-auto h-12 w-12 text-primary" aria-hidden />
          <h1 className="text-2xl font-bold">{exam?.title ?? t("take.title")}</h1>
          {exam?.description && <p className="text-sm text-muted-foreground">{exam.description}</p>}
          {exam && (
            <p className="text-sm text-muted-foreground">
              {exam.questions_count} {t("student.questions")} · {exam.duration_minutes} {t("minutes")} · {t("student.attemptsAllowed")}: {exam.max_attempts}
            </p>
          )}
          {startError && <p role="alert" className="rounded-lg border border-accent-live/50 bg-accent-live/10 px-3 py-2 text-sm">{startError}</p>}
          {examQ.isError && <p role="alert" className="text-sm text-accent-live">{tc("connectionError")}</p>}
          <Button size="lg" disabled={startMut.isPending || examQ.isError} onClick={() => startMut.mutate()}>
            <Play className="h-5 w-5" aria-hidden /> {t("student.start")}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

// --- Runner ---------------------------------------------------------------------
function AttemptRunner({
  attempt, examTitle, onFinished,
}: {
  attempt: ExamAttempt;
  examTitle: string;
  onFinished: (attempt: ExamAttempt, expired: boolean) => void;
}) {
  const t = useTranslations("exams");
  const tc = useTranslations("common");
  const [drafts, setDrafts] = useState<DraftMap>(() => {
    const map: DraftMap = {};
    for (const q of attempt.questions) {
      map[q.question_id] = {
        selected_option_id: q.answer?.selected_option_id ?? null,
        selected_boolean: q.answer?.selected_boolean ?? null,
        essay_text: q.answer?.essay_text ?? "",
        image_url: q.answer?.image_url ?? "",
      };
    }
    return map;
  });
  const [current, setCurrent] = useState(0);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const finishedRef = useRef(false);

  // Server-clock countdown: offset between server_now and the client clock is
  // captured once; the deadline itself always comes from the server payload.
  const offsetRef = useRef(0);
  if (offsetRef.current === 0 && attempt.server_now) {
    offsetRef.current = serverClockOffsetMs(attempt.server_now, Date.now());
  }
  const deadlineMs = attempt.deadline_at ? new Date(attempt.deadline_at).getTime() : 0;
  const [remaining, setRemaining] = useState<number>(attempt.remaining_seconds);

  const submitMut = useMutation({
    mutationFn: () => submitAttempt(attempt.id),
    onSuccess: (res) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      onFinished(res.attempt, res.attempt.status === "expired");
    },
    onError: () => {
      // If the submit call itself failed, pull the authoritative result.
      fetchAttemptResult(attempt.id)
        .then((res) => { if (!finishedRef.current) { finishedRef.current = true; onFinished(res.attempt, res.attempt.status === "expired"); } })
        .catch(() => undefined);
    },
  });
  const submitRef = useRef(submitMut);
  submitRef.current = submitMut;

  useEffect(() => {
    const tick = () => {
      const left = remainingSecondsMs(deadlineMs, offsetRef.current, Date.now());
      setRemaining(left);
      if (left <= 0 && !finishedRef.current) {
        // Time over — the server force-submits with whatever was autosaved.
        submitRef.current.mutate();
      }
    };
    tick();
    const iv = setInterval(tick, 500);
    return () => clearInterval(iv);
  }, [deadlineMs]);

  useEffect(() => () => { Object.values(timers.current).forEach(clearTimeout); }, []);

  const scheduleSave = useCallback((questionId: string, draft: DraftMap[string]) => {
    if (timers.current[questionId]) clearTimeout(timers.current[questionId]);
    timers.current[questionId] = setTimeout(async () => {
      setSaveState("saving");
      const payload: AnswerDraft = {
        question_id: questionId,
        selected_option_id: draft.selected_option_id,
        selected_boolean: draft.selected_boolean,
        essay_text: draft.essay_text || null,
        image_url: draft.image_url || null,
      };
      try {
        const res = await autosaveAnswers(attempt.id, [payload]);
        const saved = res.answers.find((a) => a.question_id === questionId);
        setSavedAt(saved?.autosaved_at ?? res.server_now);
        setSaveState("saved");
        setSaveError(null);
      } catch (e) {
        const err = e as ApiError;
        if (err.code === "ATTEMPT_EXPIRED") {
          // Server already force-submitted — jump straight to the result.
          try {
            const res = await fetchAttemptResult(attempt.id);
            if (!finishedRef.current) { finishedRef.current = true; onFinished(res.attempt, true); }
          } catch { /* result fetch retried by the parent screens */ }
          return;
        }
        setSaveState("error");
        setSaveError(t("take.saveError"));
      }
    }, 900);
  }, [attempt.id, onFinished, t]);

  const updateDraft = (questionId: string, patch: Partial<DraftMap[string]>) => {
    setDrafts((prev) => {
      const next = { ...prev, [questionId]: { ...prev[questionId], ...patch } };
      scheduleSave(questionId, next[questionId]);
      return next;
    });
  };

  const questions = attempt.questions;
  const answeredCount = questions.filter((q) => isAnswered(q, drafts[q.question_id])).length;
  const unanswered = questions.length - answeredCount;
  const currentQ = questions[current];
  const { mm, ss } = formatCountdown(remaining);
  const danger = isTimeDanger(remaining);

  return (
    <div className="space-y-4">
      <div className="sticky top-0 z-30 -mx-1 rounded-2xl border border-border bg-surface/95 px-4 py-3 shadow-sm backdrop-blur">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="min-w-0 flex-1 truncate font-bold">{examTitle}</h1>
          <div
            className={cn(
              "flex items-center gap-2 rounded-full px-3 py-1 font-mono text-lg font-bold tabular-nums",
              danger ? "bg-accent-live text-white" : "bg-background text-foreground"
            )}
            role="timer"
            aria-label={`${t("take.timeLeft")}: ${mm}:${ss}`}
          >
            <AlarmClock className="h-5 w-5" aria-hidden /> <span dir="ltr">{mm}:{ss}</span>
          </div>
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground" aria-live="polite">
            {saveState === "saving" && <><Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> {t("take.saving")}</>}
            {saveState === "saved" && <><CloudUpload className="h-3.5 w-3.5 text-accent-teal" aria-hidden /> {t("take.saved")}{savedAt ? ` · ${new Date(savedAt).toLocaleTimeString("ar-EG", { timeStyle: "short" })}` : ""}</>}
            {saveState === "error" && <span className="text-accent-live">{saveError}</span>}
          </span>
          <Button variant="live" onClick={() => setConfirmOpen(true)} disabled={submitMut.isPending}>
            <Flag className="h-4 w-4" aria-hidden /> {t("take.submit")}
          </Button>
        </div>
        {danger && remaining > 0 && <p className="mt-1 text-xs font-semibold text-accent-live">{t("take.timeWarning")}</p>}
      </div>

      <div className="flex flex-col gap-4 lg:flex-row">
        <div className="min-w-0 flex-1">
          {currentQ && (
            <QuestionCard
              key={currentQ.question_id}
              question={currentQ}
              index={current}
              total={questions.length}
              draft={drafts[currentQ.question_id]}
              onChange={(patch) => updateDraft(currentQ.question_id, patch)}
            />
          )}
          <div className="mt-4 flex items-center gap-2">
            <Button variant="outline" disabled={current === 0} onClick={() => setCurrent((c) => Math.max(0, c - 1))}>
              <ArrowRight className="h-4 w-4 ltr:rotate-180" aria-hidden /> {t("take.prev")}
            </Button>
            <span className="mx-auto text-sm text-muted-foreground">
              {t("take.question")} {current + 1} {t("take.of")} {questions.length}
            </span>
            <Button variant="outline" disabled={current >= questions.length - 1} onClick={() => setCurrent((c) => Math.min(questions.length - 1, c + 1))}>
              {t("take.next")} <ArrowLeft className="h-4 w-4 ltr:rotate-180" aria-hidden />
            </Button>
          </div>
        </div>

        <aside className="lg:w-56" aria-label={t("take.questionNav")}>
          <Card>
            <CardContent className="py-4">
              <p className="mb-3 text-sm font-semibold">
                {answeredCount} / {questions.length} {t("take.answered")}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {questions.map((q, i) => {
                  const answered = isAnswered(q, drafts[q.question_id]);
                  return (
                    <button
                      key={q.question_id}
                      onClick={() => setCurrent(i)}
                      aria-current={i === current ? "true" : undefined}
                      aria-label={`${t("take.question")} ${i + 1} — ${answered ? t("take.answered") : t("take.notAnswered")}`}
                      className={cn(
                        "h-9 w-9 rounded-lg border text-sm font-semibold transition-colors",
                        i === current
                          ? "border-primary bg-primary text-primary-foreground"
                          : answered
                            ? "border-accent-teal bg-accent-teal/15 text-foreground"
                            : "border-border bg-surface text-muted-foreground hover:bg-background"
                      )}
                    >
                      {i + 1}
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>

      <Modal open={confirmOpen} onClose={() => setConfirmOpen(false)} title={t("take.submitConfirmTitle")}>
        <p className="text-sm text-muted-foreground">{t("take.submitConfirmBody")}</p>
        {unanswered > 0 && (
          <p className="mt-2 text-sm font-semibold text-accent-live">{t("take.submitConfirmUnanswered", { count: unanswered })}</p>
        )}
        <div className="mt-4 flex gap-2">
          <Button variant="live" disabled={submitMut.isPending} onClick={() => { setConfirmOpen(false); submitMut.mutate(); }}>
            {t("take.confirmSubmit")}
          </Button>
          <Button variant="outline" onClick={() => setConfirmOpen(false)}>{tc("cancel")}</Button>
        </div>
      </Modal>
    </div>
  );
}

function isAnswered(q: AttemptQuestion, draft?: DraftMap[string]): boolean {
  if (!draft) return false;
  if (q.type === "mcq") return !!draft.selected_option_id;
  if (q.type === "true_false") return draft.selected_boolean !== null;
  return draft.essay_text.trim().length > 0 || draft.image_url.trim().length > 0;
}

function QuestionCard({
  question, index, total, draft, onChange,
}: {
  question: AttemptQuestion;
  index: number;
  total: number;
  draft: DraftMap[string];
  onChange: (patch: Partial<DraftMap[string]>) => void;
}) {
  const t = useTranslations("exams");
  return (
    <Card>
      <CardContent className="space-y-4 py-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="primary">{t("take.question")} {index + 1} {t("take.of")} {total}</Badge>
          <Badge variant="outline">{question.points} {t("take.points")}</Badge>
        </div>
        <p className="whitespace-pre-wrap text-lg font-medium leading-relaxed">{question.body}</p>
        {question.image_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={question.image_url} alt="" className="max-h-64 rounded-xl border border-border object-contain" />
        )}

        {question.type === "mcq" && (
          <div className="space-y-2" role="radiogroup" aria-label={question.body}>
            {question.options.map((opt) => (
              <label
                key={opt.id}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-base transition-colors",
                  draft.selected_option_id === opt.id ? "border-primary bg-primary/10 font-semibold" : "border-border hover:bg-background"
                )}
              >
                <input
                  type="radio"
                  name={`q-${question.question_id}`}
                  checked={draft.selected_option_id === opt.id}
                  onChange={() => onChange({ selected_option_id: opt.id })}
                  className="h-4 w-4 accent-primary"
                />
                {opt.body}
              </label>
            ))}
          </div>
        )}

        {question.type === "true_false" && (
          <div className="flex gap-2" role="radiogroup" aria-label={question.body}>
            {([true, false] as const).map((v) => (
              <label
                key={String(v)}
                className={cn(
                  "flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-3 text-base transition-colors",
                  draft.selected_boolean === v ? "border-primary bg-primary/10 font-semibold" : "border-border hover:bg-background"
                )}
              >
                <input
                  type="radio"
                  name={`q-${question.question_id}`}
                  checked={draft.selected_boolean === v}
                  onChange={() => onChange({ selected_boolean: v })}
                  className="h-4 w-4 accent-primary"
                />
                {v ? t("questionForm.true") : t("questionForm.false")}
              </label>
            ))}
          </div>
        )}

        {question.type === "essay" && (
          <div className="space-y-3">
            <textarea
              rows={6}
              value={draft.essay_text}
              onChange={(e) => onChange({ essay_text: e.target.value })}
              placeholder={t("take.essayPlaceholder")}
              aria-label={question.body}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            {question.allow_image_answer && (
              <div className="space-y-1">
                <Label htmlFor={`img-${question.question_id}`}>{t("take.answerImageUrl")}</Label>
                <Input
                  id={`img-${question.question_id}`} type="url" dir="ltr" placeholder="https://…"
                  value={draft.image_url} onChange={(e) => onChange({ image_url: e.target.value })}
                />
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// --- Result -----------------------------------------------------------------------
export function ResultView({ attempt, examTitle, expiredNotice }: { attempt: ExamAttempt; examTitle: string; expiredNotice?: boolean }) {
  const t = useTranslations("exams");
  const result = attempt.result;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href={`/app/exams/${attempt.exam_id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-primary">
        <ArrowRight className="h-4 w-4 ltr:rotate-180" aria-hidden /> {t("result.backToExam")}
      </Link>

      {expiredNotice && (
        <Card className="border-accent-live/60">
          <CardContent className="py-4">
            <p className="font-bold text-accent-live">{t("take.expiredTitle")}</p>
            <p className="text-sm text-muted-foreground">{t("take.expiredBody")}</p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="space-y-3 py-6 text-center">
          <h1 className="text-xl font-bold">{examTitle || t("result.title")}</h1>
          {result ? (
            <>
              <p className="font-mono text-5xl font-bold tabular-nums" dir="ltr">
                {result.percentage !== null && result.percentage !== undefined ? `${result.percentage}%` : "—"}
              </p>
              <p className="text-sm text-muted-foreground">
                {t("result.score")}: {result.score ?? "—"} / {result.total_points ?? "—"} · {t("result.passingIs")}: {result.passing_percentage}%
              </p>
              {result.passed !== null && result.passed !== undefined && (
                <Badge variant={result.passed ? "teal" : "live"} className="px-4 py-1 text-sm">
                  {result.passed ? t("result.passed") : t("result.failed")}
                </Badge>
              )}
              {result.has_pending_essays ? (
                <p className="mx-auto max-w-md rounded-lg bg-accent-live/10 px-3 py-2 text-sm text-accent-live">{t("result.pendingEssays")}</p>
              ) : (
                <p className="text-xs text-muted-foreground">{t("result.finalGrade")}</p>
              )}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">{t("result.pendingGrade")}</p>
          )}
        </CardContent>
      </Card>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-bold"><Eye className="h-5 w-5 text-primary" aria-hidden /> {t("result.reviewTitle")}</h2>
        {attempt.questions.map((q, i) => (
          <ResultQuestion key={q.question_id} question={q} index={i} />
        ))}
      </section>
    </div>
  );
}

function ResultQuestion({ question, index }: { question: AttemptQuestion; index: number }) {
  const t = useTranslations("exams");
  const ans = question.answer;
  const yourAnswer =
    question.type === "mcq"
      ? (question.options.find((o) => o.id === ans?.selected_option_id)?.body ?? null)
      : question.type === "true_false"
        ? (ans?.selected_boolean === null || ans?.selected_boolean === undefined ? null : ans.selected_boolean ? t("questionForm.true") : t("questionForm.false"))
        : (ans?.essay_text ?? null);
  const correctAnswer =
    question.type === "mcq"
      ? (question.options.find((o) => o.id === question.correct_option_id)?.body ?? null)
      : question.type === "true_false"
        ? (question.correct_boolean === null || question.correct_boolean === undefined ? null : question.correct_boolean ? t("questionForm.true") : t("questionForm.false"))
        : null;

  return (
    <Card>
      <CardContent className="space-y-2 py-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-muted-foreground">{index + 1}.</span>
          <p className="min-w-0 flex-1 whitespace-pre-wrap font-medium">{question.body}</p>
          {question.type === "essay" ? (
            question.grading_status === "pending" ? (
              <Badge variant="live">{t("result.pendingGrade")}</Badge>
            ) : (
              <Badge variant="outline">{t("result.awarded", { awarded: question.points_awarded ?? 0, max: question.points })}</Badge>
            )
          ) : question.is_correct ? (
            <Badge variant="teal"><CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> {t("result.correct")}</Badge>
          ) : (
            <Badge variant="live"><XCircle className="h-3.5 w-3.5" aria-hidden /> {t("result.wrong")}</Badge>
          )}
        </div>
        {question.image_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={question.image_url} alt="" className="max-h-40 rounded-lg border border-border object-contain" />
        )}
        <p className="text-sm">
          <span className="font-semibold text-muted-foreground">{t("result.yourAnswer")}: </span>
          {yourAnswer ?? <span className="text-muted-foreground">{t("result.noAnswerGiven")}</span>}
        </p>
        {ans?.image_url && (
          <a href={ans.image_url} target="_blank" rel="noreferrer" className="inline-block text-sm font-semibold text-primary underline">
            {t("grading.answerImage")}
          </a>
        )}
        {question.type !== "essay" && correctAnswer && !question.is_correct && (
          <p className="text-sm">
            <span className="font-semibold text-muted-foreground">{t("result.correctAnswer")}: </span>
            <span className="text-accent-teal">{correctAnswer}</span>
          </p>
        )}
        {question.grader_note && (
          <p className="rounded-lg bg-background px-3 py-2 text-sm">
            <span className="font-semibold">{t("result.graderNote")}: </span>{question.grader_note}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
