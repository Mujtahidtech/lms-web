"use client";
import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ArrowRight, Check, Pencil, Plus, Trash2 } from "lucide-react";
import { Badge, Button, Card, CardContent, Input, Label, Modal, Skeleton } from "@/src/shared/ui";
import { useSessionStore } from "@/src/shared/lib/store";
import {
  createQuestion, deleteBank, deleteQuestion, fetchBank, updateBank, updateQuestion,
  type Question, type QuestionFormBody,
} from "@/src/entities/exam";
import { QuestionTypeBadge } from "./exam-bits";
import { QuestionForm } from "./question-form";
import { ErrorCard } from "./banks-tab";

export function BankDetailPage() {
  const params = useParams<{ bankId: string }>();
  const bankId = params?.bankId ?? "";
  const t = useTranslations("exams");
  const tc = useTranslations("common");
  const router = useRouter();
  const tenantId = useSessionStore((s) => s.tenantId);
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [bankTitle, setBankTitle] = useState<string | null>(null);
  const [bankSubject, setBankSubject] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Question | null>(null);
  const [confirmDeleteBank, setConfirmDeleteBank] = useState(false);
  const [confirmDeleteQ, setConfirmDeleteQ] = useState<Question | null>(null);

  const q = useQuery({
    queryKey: ["assessments", "bank", bankId, tenantId],
    queryFn: () => fetchBank(bankId),
    retry: false,
    enabled: !!bankId,
  });
  const bank = q.data?.question_bank;
  const questions = bank?.questions ?? [];

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["assessments", "bank", bankId] });
    qc.invalidateQueries({ queryKey: ["assessments", "banks"] });
  };
  const onErr = (e: { message?: string }) => { setError(e?.message ?? tc("serverError")); setSaved(false); };

  const bankMut = useMutation({
    mutationFn: () => updateBank(bankId, { title: (bankTitle ?? bank?.title ?? "").trim(), subject: (bankSubject ?? bank?.subject ?? "") || null }),
    onSuccess: () => { setSaved(true); setError(null); invalidate(); },
    onError: onErr,
  });
  const deleteBankMut = useMutation({
    mutationFn: () => deleteBank(bankId),
    onSuccess: () => { invalidate(); router.replace("/app/exams"); },
    onError: onErr,
  });
  const createQMut = useMutation({
    mutationFn: (body: QuestionFormBody) => createQuestion(bankId, body),
    onSuccess: () => { setAdding(false); setError(null); invalidate(); },
    onError: onErr,
  });
  const updateQMut = useMutation({
    mutationFn: (body: QuestionFormBody) => updateQuestion(editing!.id, body),
    onSuccess: () => { setEditing(null); setError(null); invalidate(); },
    onError: onErr,
  });
  const deleteQMut = useMutation({
    mutationFn: (id: string) => deleteQuestion(id),
    onSuccess: () => { setConfirmDeleteQ(null); invalidate(); },
    onError: onErr,
  });

  return (
    <div className="space-y-6">
      <Link href="/app/exams" className="inline-flex items-center gap-1 text-sm font-semibold text-primary">
        <ArrowRight className="h-4 w-4 rtl:rotate-0 ltr:rotate-180" aria-hidden /> {t("banks.backToBanks")}
      </Link>

      {q.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-32 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
        </div>
      ) : q.isError || !bank ? (
        <ErrorCard onRetry={() => q.refetch()} />
      ) : (
        <>
          <Card>
            <CardContent className="space-y-3 py-5">
              <h1 className="text-xl font-bold">{t("banks.editBank")}</h1>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="bank-edit-title">{t("banks.name")}</Label>
                  <Input
                    id="bank-edit-title"
                    value={bankTitle ?? bank.title}
                    onChange={(e) => setBankTitle(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="bank-edit-subject">{t("banks.subject")}</Label>
                  <Input
                    id="bank-edit-subject"
                    value={bankSubject ?? bank.subject ?? ""}
                    onChange={(e) => setBankSubject(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button disabled={bankMut.isPending} onClick={() => bankMut.mutate()}>{tc("save")}</Button>
                {saved && !error && (
                  <span className="flex items-center gap-1 text-sm text-accent-teal"><Check className="h-4 w-4" aria-hidden /> {t("saved")}</span>
                )}
                <Button variant="ghost" className="ms-auto text-accent-live" onClick={() => setConfirmDeleteBank(true)}>
                  <Trash2 className="h-4 w-4" aria-hidden /> {t("banks.delete")}
                </Button>
              </div>
              {error && <p role="alert" className="text-sm text-accent-live">{error}</p>}
            </CardContent>
          </Card>

          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-bold">
              {t("colQuestions")} <span className="text-sm font-normal text-muted-foreground">({questions.length})</span>
            </h2>
            {!adding && !editing && (
              <Button className="ms-auto" size="sm" onClick={() => setAdding(true)}>
                <Plus className="h-4 w-4" aria-hidden /> {t("banks.addQuestion")}
              </Button>
            )}
          </div>

          {adding && (
            <Card>
              <CardContent className="py-5">
                <QuestionForm pending={createQMut.isPending} error={error} onSubmit={(b) => createQMut.mutate(b)} onCancel={() => setAdding(false)} />
              </CardContent>
            </Card>
          )}
          {editing && (
            <Card>
              <CardContent className="py-5">
                <h3 className="mb-3 font-bold">{t("banks.editQuestion")}</h3>
                <QuestionForm initial={editing} pending={updateQMut.isPending} error={error} onSubmit={(b) => updateQMut.mutate(b)} onCancel={() => setEditing(null)} />
              </CardContent>
            </Card>
          )}

          {questions.length === 0 && !adding ? (
            <Card>
              <CardContent className="py-8 text-center text-sm text-muted-foreground">{t("banks.questionsEmpty")}</CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {questions.map((question, i) => (
                <Card key={question.id}>
                  <CardContent className="space-y-2 py-4">
                    <div className="flex flex-wrap items-start gap-2">
                      <span className="font-bold text-muted-foreground">{i + 1}.</span>
                      <p className="min-w-0 flex-1 whitespace-pre-wrap font-medium">{question.body}</p>
                      <QuestionTypeBadge type={question.type} />
                      <Badge variant="outline">{question.points} {t("banks.points")}</Badge>
                    </div>
                    {question.image_url && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={question.image_url} alt="" className="max-h-40 rounded-lg border border-border object-contain" />
                    )}
                    {question.type === "mcq" && question.options && (
                      <ul className="space-y-1 ps-6 text-sm">
                        {question.options.map((o) => (
                          <li key={o.id} className={o.id === question.correct_option_id ? "font-semibold text-accent-teal" : "text-muted-foreground"}>
                            {o.id === question.correct_option_id ? "✓ " : "• "}{o.body}
                            {o.id === question.correct_option_id && <span className="ms-1 text-xs">({t("banks.correctAnswer")})</span>}
                          </li>
                        ))}
                      </ul>
                    )}
                    {question.type === "true_false" && (
                      <p className="ps-6 text-sm">
                        {t("banks.correctAnswer")}: <span className="font-semibold text-accent-teal">{question.correct_boolean ? t("questionForm.true") : t("questionForm.false")}</span>
                      </p>
                    )}
                    <div className="flex gap-2 ps-6">
                      <Button size="sm" variant="outline" onClick={() => { setEditing(question); setAdding(false); }}>
                        <Pencil className="h-3.5 w-3.5" aria-hidden /> {t("edit")}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setConfirmDeleteQ(question)}>
                        <Trash2 className="h-3.5 w-3.5 text-accent-live" aria-hidden /> {t("banks.deleteQuestion")}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      <Modal open={confirmDeleteBank} onClose={() => setConfirmDeleteBank(false)} title={t("banks.delete")}>
        <p className="text-sm text-muted-foreground">{t("banks.deleteConfirm")}</p>
        <div className="mt-4 flex gap-2">
          <Button variant="live" disabled={deleteBankMut.isPending} onClick={() => deleteBankMut.mutate()}>{t("banks.delete")}</Button>
          <Button variant="outline" onClick={() => setConfirmDeleteBank(false)}>{tc("cancel")}</Button>
        </div>
      </Modal>

      <Modal open={!!confirmDeleteQ} onClose={() => setConfirmDeleteQ(null)} title={t("banks.deleteQuestion")}>
        <p className="text-sm text-muted-foreground">{t("banks.deleteQuestionConfirm")}</p>
        <div className="mt-4 flex gap-2">
          <Button variant="live" disabled={deleteQMut.isPending} onClick={() => confirmDeleteQ && deleteQMut.mutate(confirmDeleteQ.id)}>
            {t("banks.deleteQuestion")}
          </Button>
          <Button variant="outline" onClick={() => setConfirmDeleteQ(null)}>{tc("cancel")}</Button>
        </div>
      </Modal>
    </div>
  );
}
