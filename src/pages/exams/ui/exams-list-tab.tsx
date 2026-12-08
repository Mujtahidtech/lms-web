"use client";
import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { BarChart3, Pencil, Plus, Rocket, Trash2, Undo2 } from "lucide-react";
import { Button, Modal } from "@/src/shared/ui";
import { useSessionStore } from "@/src/shared/lib/store";
import { deleteExam, fetchExams, publishExam, updateExam, type Exam } from "@/src/entities/exam";
import { fetchCourses } from "@/src/entities/course";
import { DataTable, type DataColumn } from "@/src/widgets/data-table";
import { ExamStatusBadge } from "./exam-bits";

export function ExamsListTab() {
  const t = useTranslations("exams");
  const tc = useTranslations("common");
  const tenantId = useSessionStore((s) => s.tenantId);
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Exam | null>(null);

  const q = useQuery({ queryKey: ["assessments", "exams", tenantId], queryFn: fetchExams, retry: false });
  const coursesQ = useQuery({ queryKey: ["academics", "courses", tenantId], queryFn: fetchCourses, retry: false });
  const exams = q.data?.exams ?? [];
  const courseTitle = (id: string | null) =>
    id ? (coursesQ.data?.courses.find((c) => c.id === id)?.title ?? "—") : t("noCourse");

  const invalidate = () => qc.invalidateQueries({ queryKey: ["assessments", "exams"] });
  const onErr = (e: { code?: string; message?: string }) =>
    setError(e?.code === "EXAM_HAS_NO_QUESTIONS" ? t("publishNoQuestions") : (e?.message ?? tc("serverError")));
  const publishMut = useMutation({
    mutationFn: (id: string) => publishExam(id),
    onSuccess: () => { setError(null); invalidate(); },
    onError: onErr,
  });
  const unpublishMut = useMutation({
    mutationFn: (id: string) => updateExam(id, { status: "draft" }),
    onSuccess: () => { setError(null); invalidate(); },
    onError: onErr,
  });
  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteExam(id),
    onSuccess: () => { setConfirmDelete(null); invalidate(); },
    onError: onErr,
  });

  const columns: DataColumn<Exam>[] = [
    {
      key: "title", header: t("colTitle"), sortValue: (e) => e.title, searchValue: (e) => `${e.title} ${e.description ?? ""}`,
      render: (e) => (
        <span>
          <span className="font-semibold">{e.title}</span>
          {e.description && <span className="block max-w-md truncate text-xs font-normal text-muted-foreground">{e.description}</span>}
        </span>
      ),
    },
    { key: "course", header: t("colCourse"), render: (e) => courseTitle(e.course_id), searchValue: (e) => courseTitle(e.course_id) },
    { key: "status", header: t("colStatus"), render: (e) => <ExamStatusBadge status={e.status} />, sortValue: (e) => e.status },
    { key: "questions", header: t("colQuestions"), render: (e) => `${e.questions_count} · ${e.total_points} ${t("take.points")}`, sortValue: (e) => e.questions_count },
    { key: "duration", header: t("colDuration"), render: (e) => `${e.duration_minutes} ${t("minutes")}`, sortValue: (e) => e.duration_minutes },
    {
      key: "actions", header: t("colActions"),
      render: (e) => (
        <span className="flex flex-wrap gap-1.5">
          <Link href={`/app/exams/${e.id}`}>
            <Button size="sm" variant="outline"><Pencil className="h-3.5 w-3.5" aria-hidden /> {t("edit")}</Button>
          </Link>
          <Link href={`/app/exams/${e.id}/report`}>
            <Button size="sm" variant="outline"><BarChart3 className="h-3.5 w-3.5" aria-hidden /> {t("report")}</Button>
          </Link>
          {e.status === "published" ? (
            <Button size="sm" variant="ghost" disabled={unpublishMut.isPending} onClick={() => unpublishMut.mutate(e.id)}>
              <Undo2 className="h-3.5 w-3.5" aria-hidden /> {t("unpublish")}
            </Button>
          ) : (
            <Button size="sm" disabled={publishMut.isPending} onClick={() => publishMut.mutate(e.id)}>
              <Rocket className="h-3.5 w-3.5" aria-hidden /> {t("publish")}
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(e)} aria-label={t("delete")}>
            <Trash2 className="h-3.5 w-3.5 text-accent-live" aria-hidden />
          </Button>
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/app/exams/new" className="ms-auto">
          <Button><Plus className="h-4 w-4" aria-hidden /> {t("create")}</Button>
        </Link>
      </div>
      {error && <p role="alert" className="rounded-lg border border-accent-live/50 bg-accent-live/10 px-3 py-2 text-sm">{error}</p>}
      <DataTable columns={columns} rows={exams} loading={q.isLoading} error={q.isError} onRetry={() => q.refetch()} emptyText={t("empty")} searchPlaceholder={t("search")} />

      <Modal open={!!confirmDelete} onClose={() => setConfirmDelete(null)} title={t("delete")}>
        <p className="text-sm text-muted-foreground">{t("deleteConfirm")}</p>
        <div className="mt-4 flex gap-2">
          <Button variant="live" disabled={deleteMut.isPending} onClick={() => confirmDelete && deleteMut.mutate(confirmDelete.id)}>
            {t("delete")}
          </Button>
          <Button variant="outline" onClick={() => setConfirmDelete(null)}>{tc("cancel")}</Button>
        </div>
      </Modal>
    </div>
  );
}
