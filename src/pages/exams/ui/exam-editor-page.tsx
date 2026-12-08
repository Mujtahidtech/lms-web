"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ArrowRight, Check, Link2, Rocket, Trash2, Unlink } from "lucide-react";
import { Button, Card, CardContent, Input, Label, Modal, Skeleton } from "@/src/shared/ui";
import { useSessionStore } from "@/src/shared/lib/store";
import { useShell } from "@/src/widgets/app-shell";
import {
  attachExamQuestions, createExam, deleteExam, detachExamQuestion, fetchBankQuestions, fetchBanks,
  fetchExam, publishExam, updateExam, type Exam, type ExamFormBody,
} from "@/src/entities/exam";
import { fetchCourses } from "@/src/entities/course";
import { ExamStatusBadge, QuestionTypeBadge, fromLocalInput, selectCls, textareaCls, toLocalInput } from "./exam-bits";
import { ErrorCard } from "./banks-tab";
import { StudentExamDetailPage } from "./exam-detail-page";

/** /app/exams/[id] — staff get the editor, students get the detail view. */
export function ExamByRolePage() {
  const { isStaff } = useShell();
  return isStaff ? <ExamEditorPage /> : <StudentExamDetailPage />;
}

export function ExamEditorPage() {
  const params = useParams<{ id?: string }>();
  const examId = params?.id;
  return examId ? <ExamEditor examId={examId} /> : <ExamCreate />;
}

function BackLink() {
  const t = useTranslations("exams");
  return (
    <Link href="/app/exams" className="inline-flex items-center gap-1 text-sm font-semibold text-primary">
      <ArrowRight className="h-4 w-4 ltr:rotate-180" aria-hidden /> {t("form.backToList")}
    </Link>
  );
}

function ExamCreate() {
  const t = useTranslations("exams");
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const mut = useMutation({
    mutationFn: createExam,
    onSuccess: (res) => router.replace(`/app/exams/${res.exam.id}`),
    onError: (e: { message?: string }) => setError(e?.message ?? t("form.notFound")),
  });
  return (
    <div className="space-y-6">
      <BackLink />
      <h1 className="text-2xl font-bold">{t("create")}</h1>
      <ExamDetailsForm submitLabel={t("form.saveCreate")} pending={mut.isPending} error={error} onSubmit={(b) => mut.mutate(b)} />
    </div>
  );
}

function ExamEditor({ examId }: { examId: string }) {
  const t = useTranslations("exams");
  const tc = useTranslations("common");
  const router = useRouter();
  const tenantId = useSessionStore((s) => s.tenantId);
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const q = useQuery({ queryKey: ["assessments", "exam", examId, tenantId], queryFn: () => fetchExam(examId), retry: false });
  const exam = q.data?.exam;

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["assessments", "exam", examId] });
    qc.invalidateQueries({ queryKey: ["assessments", "exams"] });
  };
  const onErr = (e: { code?: string; message?: string }) => {
    setError(e?.code === "EXAM_HAS_NO_QUESTIONS" ? t("publishNoQuestions") : (e?.message ?? tc("serverError")));
    setSaved(false);
  };
  const saveMut = useMutation({
    mutationFn: (body: Partial<ExamFormBody>) => updateExam(examId, body),
    onSuccess: () => { setSaved(true); setError(null); invalidate(); },
    onError: onErr,
  });
  const publishMut = useMutation({ mutationFn: () => publishExam(examId), onSuccess: () => { setError(null); invalidate(); }, onError: onErr });
  const unpublishMut = useMutation({
    mutationFn: () => updateExam(examId, { status: "draft" }),
    onSuccess: () => { setError(null); invalidate(); },
    onError: onErr,
  });
  const deleteMut = useMutation({
    mutationFn: () => deleteExam(examId),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["assessments", "exams"] }); router.replace("/app/exams"); },
    onError: onErr,
  });

  if (q.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-40 rounded-xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }
  if (q.isError || !exam) {
    return (
      <div className="space-y-4">
        <BackLink />
        <ErrorCard onRetry={() => q.refetch()} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <BackLink />
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">{exam.title}</h1>
        <ExamStatusBadge status={exam.status} />
        <div className="ms-auto flex flex-wrap gap-2">
          {exam.status === "published" ? (
            <Button variant="outline" disabled={unpublishMut.isPending} onClick={() => unpublishMut.mutate()}>{t("unpublish")}</Button>
          ) : (
            <Button disabled={publishMut.isPending} onClick={() => publishMut.mutate()}>
              <Rocket className="h-4 w-4" aria-hidden /> {t("publish")}
            </Button>
          )}
          <Button variant="ghost" className="text-accent-live" onClick={() => setConfirmDelete(true)}>
            <Trash2 className="h-4 w-4" aria-hidden /> {t("delete")}
          </Button>
        </div>
      </div>
      {error && <p role="alert" className="rounded-lg border border-accent-live/50 bg-accent-live/10 px-3 py-2 text-sm">{error}</p>}
      {saved && !error && (
        <p className="flex items-center gap-1 text-sm text-accent-teal"><Check className="h-4 w-4" aria-hidden /> {t("saved")}</p>
      )}

      <ExamDetailsForm
        key={exam.id + exam.title}
        initial={exam}
        submitLabel={t("form.save")}
        pending={saveMut.isPending}
        error={null}
        onSubmit={(b) => saveMut.mutate(b)}
      />

      <AttachQuestions exam={exam} onError={onErr} onDone={invalidate} />

      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title={t("delete")}>
        <p className="text-sm text-muted-foreground">{t("deleteConfirm")}</p>
        <div className="mt-4 flex gap-2">
          <Button variant="live" disabled={deleteMut.isPending} onClick={() => deleteMut.mutate()}>{t("delete")}</Button>
          <Button variant="outline" onClick={() => setConfirmDelete(false)}>{tc("cancel")}</Button>
        </div>
      </Modal>
    </div>
  );
}

// --- Details form (create + edit) ---------------------------------------------
export function ExamDetailsForm({
  initial, submitLabel, pending, error, onSubmit,
}: {
  initial?: Exam;
  submitLabel: string;
  pending: boolean;
  error: string | null;
  onSubmit: (body: ExamFormBody) => void;
}) {
  const t = useTranslations("exams");
  const tenantId = useSessionStore((s) => s.tenantId);
  const coursesQ = useQuery({ queryKey: ["academics", "courses", tenantId], queryFn: fetchCourses, retry: false });
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [courseId, setCourseId] = useState(initial?.course_id ?? "");
  const [duration, setDuration] = useState(String(initial?.duration_minutes ?? 30));
  const [maxAttempts, setMaxAttempts] = useState(String(initial?.max_attempts ?? 1));
  const [opensAt, setOpensAt] = useState(toLocalInput(initial?.opens_at));
  const [closesAt, setClosesAt] = useState(toLocalInput(initial?.closes_at));
  const [passing, setPassing] = useState(String(initial?.passing_percentage ?? 50));
  const [shuffleQ, setShuffleQ] = useState(initial?.shuffle_questions ?? false);
  const [shuffleO, setShuffleO] = useState(initial?.shuffle_options ?? false);

  const submit = () => {
    onSubmit({
      title: title.trim(),
      description: description.trim() || null,
      course_id: courseId || null,
      duration_minutes: Math.max(1, Math.trunc(Number(duration) || 30)),
      max_attempts: Math.max(1, Math.trunc(Number(maxAttempts) || 1)),
      opens_at: fromLocalInput(opensAt),
      closes_at: fromLocalInput(closesAt),
      passing_percentage: Math.min(100, Math.max(0, Math.trunc(Number(passing) || 50))),
      shuffle_questions: shuffleQ,
      shuffle_options: shuffleO,
    });
  };

  return (
    <Card>
      <CardContent className="space-y-4 py-5">
        <div className="space-y-1">
          <Label htmlFor="exam-title">{t("form.title")}</Label>
          <Input id="exam-title" value={title} onChange={(e) => setTitle(e.target.value)} required />
        </div>
        <div className="space-y-1">
          <Label htmlFor="exam-desc">{t("form.description")}</Label>
          <textarea id="exam-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className={textareaCls} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1">
            <Label htmlFor="exam-course">{t("form.course")}</Label>
            <select id="exam-course" value={courseId} onChange={(e) => setCourseId(e.target.value)} className={selectCls}>
              <option value="">{t("form.noCourseOption")}</option>
              {(coursesQ.data?.courses ?? []).map((c) => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="exam-duration">{t("form.duration")}</Label>
            <Input id="exam-duration" type="number" min={1} value={duration} onChange={(e) => setDuration(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="exam-attempts">{t("form.maxAttempts")}</Label>
            <Input id="exam-attempts" type="number" min={1} value={maxAttempts} onChange={(e) => setMaxAttempts(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="exam-passing">{t("form.passing")}</Label>
            <Input id="exam-passing" type="number" min={0} max={100} value={passing} onChange={(e) => setPassing(e.target.value)} />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">{t("form.courseNote")}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="exam-opens">{t("form.opensAt")}</Label>
            <Input id="exam-opens" type="datetime-local" value={opensAt} onChange={(e) => setOpensAt(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="exam-closes">{t("form.closesAt")}</Label>
            <Input id="exam-closes" type="datetime-local" value={closesAt} onChange={(e) => setClosesAt(e.target.value)} />
          </div>
        </div>
        <div className="flex flex-wrap gap-6">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={shuffleQ} onChange={(e) => setShuffleQ(e.target.checked)} className="h-4 w-4 accent-primary" />
            {t("form.shuffleQuestions")}
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={shuffleO} onChange={(e) => setShuffleO(e.target.checked)} className="h-4 w-4 accent-primary" />
            {t("form.shuffleOptions")}
          </label>
        </div>
        {error && <p role="alert" className="text-sm text-accent-live">{error}</p>}
        <Button disabled={pending || !title.trim()} onClick={submit}>{submitLabel}</Button>
      </CardContent>
    </Card>
  );
}

// --- Attach questions from banks -------------------------------------------------
function AttachQuestions({
  exam, onError, onDone,
}: {
  exam: Exam;
  onError: (e: { code?: string; message?: string }) => void;
  onDone: () => void;
}) {
  const t = useTranslations("exams");
  const tc = useTranslations("common");
  const tenantId = useSessionStore((s) => s.tenantId);
  const [bankId, setBankId] = useState("");
  const [selected, setSelected] = useState<Record<string, { checked: boolean; points: string }>>({});

  const banksQ = useQuery({ queryKey: ["assessments", "banks", tenantId], queryFn: fetchBanks, retry: false });
  const questionsQ = useQuery({
    queryKey: ["assessments", "bank-questions", bankId, tenantId],
    queryFn: () => fetchBankQuestions(bankId),
    retry: false,
    enabled: !!bankId,
  });
  const attachedIds = useMemo(() => new Set((exam.questions ?? []).map((x) => x.id)), [exam.questions]);
  const selectedList = Object.entries(selected).filter(([, v]) => v.checked);

  const attachMut = useMutation({
    mutationFn: () =>
      attachExamQuestions(
        exam.id,
        selectedList.map(([qid, v]) => ({ question_id: qid, points: v.points.trim() ? Math.trunc(Number(v.points)) : null }))
      ),
    onSuccess: () => { setSelected({}); onDone(); },
    onError,
  });
  const detachMut = useMutation({
    mutationFn: (qid: string) => detachExamQuestion(exam.id, qid),
    onSuccess: onDone,
    onError,
  });

  return (
    <Card>
      <CardContent className="space-y-4 py-5">
        <h2 className="flex items-center gap-2 font-bold">
          <Link2 className="h-5 w-5 text-primary" aria-hidden /> {t("form.questionsTitle")}
          <span className="text-sm font-normal text-muted-foreground">
            ({exam.questions_count}) · {t("form.totalPoints")}: {exam.total_points}
          </span>
        </h2>

        {(exam.questions ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("form.questionsEmpty")}</p>
        ) : (
          <ul className="divide-y divide-border rounded-xl border border-border">
            {(exam.questions ?? []).map((question) => (
              <li key={question.exam_question_id} className="flex flex-wrap items-center gap-2 px-3 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{question.body}</span>
                  <span className="text-xs text-muted-foreground">{question.points} {t("take.points")}</span>
                </span>
                <QuestionTypeBadge type={question.type} />
                <Button size="sm" variant="ghost" disabled={detachMut.isPending} onClick={() => detachMut.mutate(question.id)}>
                  <Unlink className="h-3.5 w-3.5 text-accent-live" aria-hidden /> {t("form.detach")}
                </Button>
              </li>
            ))}
          </ul>
        )}

        <div className="space-y-3 border-t border-border pt-4">
          <h3 className="font-semibold">{t("form.attachTitle")}</h3>
          <div className="space-y-1">
            <Label htmlFor="attach-bank">{t("form.attachBank")}</Label>
            <select id="attach-bank" value={bankId} onChange={(e) => { setBankId(e.target.value); setSelected({}); }} className={selectCls}>
              <option value="">{t("form.attachPickBank")}</option>
              {(banksQ.data?.question_banks ?? []).map((b) => (
                <option key={b.id} value={b.id}>{b.title} ({b.questions_count})</option>
              ))}
            </select>
          </div>

          {bankId && questionsQ.isLoading && <Skeleton className="h-24 rounded-xl" />}
          {bankId && questionsQ.data && questionsQ.data.questions.length === 0 && (
            <p className="text-sm text-muted-foreground">{t("form.attachEmpty")}</p>
          )}
          {bankId && (questionsQ.data?.questions ?? []).length > 0 && (
            <ul className="space-y-2">
              {questionsQ.data!.questions.map((question) => {
                const attached = attachedIds.has(question.id);
                const sel = selected[question.id];
                return (
                  <li key={question.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-border px-3 py-2.5">
                    <input
                      type="checkbox"
                      disabled={attached}
                      checked={attached || !!sel?.checked}
                      onChange={(e) =>
                        setSelected((prev) => ({ ...prev, [question.id]: { checked: e.target.checked, points: prev[question.id]?.points ?? "" } }))
                      }
                      aria-label={question.body}
                      className="h-4 w-4 accent-primary"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{question.body}</span>
                      <span className="text-xs text-muted-foreground">{question.points} {t("take.points")}</span>
                    </span>
                    <QuestionTypeBadge type={question.type} />
                    {attached ? (
                      <span className="text-xs font-semibold text-accent-teal">{t("form.alreadyAttached")}</span>
                    ) : (
                      <Input
                        type="number" min={1} placeholder={t("form.pointsOverride")} aria-label={t("form.pointsOverride")}
                        value={sel?.points ?? ""}
                        onChange={(e) =>
                          setSelected((prev) => ({ ...prev, [question.id]: { checked: prev[question.id]?.checked ?? false, points: e.target.value } }))
                        }
                        className="w-36"
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          <div className="flex items-center gap-3">
            <Button disabled={attachMut.isPending || selectedList.length === 0} onClick={() => attachMut.mutate()}>
              <Link2 className="h-4 w-4" aria-hidden /> {t("form.attachButton")}
            </Button>
            {selectedList.length > 0 && (
              <span className="text-sm text-muted-foreground">{selectedList.length} {t("form.attachSelected")}</span>
            )}
            {attachMut.isError && <span className="text-sm text-accent-live">{tc("serverError")}</span>}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
