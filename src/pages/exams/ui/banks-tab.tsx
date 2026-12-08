"use client";
import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { FolderOpen, Library, Plus, Trash2 } from "lucide-react";
import { Button, Card, CardContent, Input, Label, Modal, Skeleton } from "@/src/shared/ui";
import { useSessionStore } from "@/src/shared/lib/store";
import { createBank, deleteBank, fetchBanks, type QuestionBank } from "@/src/entities/exam";
import { DataTable, type DataColumn } from "@/src/widgets/data-table";

export function BanksTab() {
  const t = useTranslations("exams");
  const tc = useTranslations("common");
  const tenantId = useSessionStore((s) => s.tenantId);
  const qc = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<QuestionBank | null>(null);

  const q = useQuery({ queryKey: ["assessments", "banks", tenantId], queryFn: fetchBanks, retry: false });
  const banks = q.data?.question_banks ?? [];

  const invalidate = () => qc.invalidateQueries({ queryKey: ["assessments", "banks"] });
  const createMut = useMutation({
    mutationFn: () => createBank({ title: title.trim(), subject: subject.trim() || null }),
    onSuccess: () => { setCreateOpen(false); setTitle(""); setSubject(""); setError(null); invalidate(); },
    onError: (e: { message?: string }) => setError(e?.message ?? tc("serverError")),
  });
  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteBank(id),
    onSuccess: () => { setConfirmDelete(null); invalidate(); },
    onError: (e: { message?: string }) => setError(e?.message ?? tc("serverError")),
  });

  const columns: DataColumn<QuestionBank>[] = [
    {
      key: "title", header: t("banks.name"), sortValue: (b) => b.title, searchValue: (b) => `${b.title} ${b.subject ?? ""}`,
      render: (b) => (
        <span>
          <span className="font-semibold">{b.title}</span>
          {b.subject && <span className="block text-xs font-normal text-muted-foreground">{b.subject}</span>}
        </span>
      ),
    },
    { key: "count", header: t("colQuestions"), render: (b) => `${b.questions_count} ${t("banks.questionsCount")}`, sortValue: (b) => b.questions_count },
    {
      key: "actions", header: t("colActions"),
      render: (b) => (
        <span className="flex flex-wrap gap-2">
          <Link href={`/app/exams/banks/${b.id}`}>
            <Button size="sm" variant="outline"><FolderOpen className="h-3.5 w-3.5" aria-hidden /> {t("banks.open")}</Button>
          </Link>
          <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(b)} aria-label={t("banks.delete")}>
            <Trash2 className="h-3.5 w-3.5 text-accent-live" aria-hidden />
          </Button>
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold"><Library className="h-5 w-5 text-primary" aria-hidden /> {t("banks.title")}</h2>
          <p className="text-sm text-muted-foreground">{t("banks.subtitle")}</p>
        </div>
        <Button className="ms-auto" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" aria-hidden /> {t("banks.create")}
        </Button>
      </div>

      {error && <p role="alert" className="rounded-lg border border-accent-live/50 bg-accent-live/10 px-3 py-2 text-sm">{error}</p>}

      <DataTable columns={columns} rows={banks} loading={q.isLoading} error={q.isError} onRetry={() => q.refetch()} emptyText={t("banks.empty")} searchPlaceholder={t("search")} />

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title={t("banks.create")}>
        <form
          className="space-y-3"
          onSubmit={(e) => { e.preventDefault(); if (title.trim()) createMut.mutate(); }}
        >
          <div className="space-y-1">
            <Label htmlFor="bank-title">{t("banks.name")}</Label>
            <Input id="bank-title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div className="space-y-1">
            <Label htmlFor="bank-subject">{t("banks.subject")}</Label>
            <Input id="bank-subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
          </div>
          <div className="flex gap-2 pt-1">
            <Button type="submit" disabled={createMut.isPending || !title.trim()}>{t("banks.saveCreate")}</Button>
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>{tc("cancel")}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={!!confirmDelete} onClose={() => setConfirmDelete(null)} title={t("banks.delete")}>
        <p className="text-sm text-muted-foreground">{t("banks.deleteConfirm")}</p>
        <div className="mt-4 flex gap-2">
          <Button variant="live" disabled={deleteMut.isPending} onClick={() => confirmDelete && deleteMut.mutate(confirmDelete.id)}>
            {t("banks.delete")}
          </Button>
          <Button variant="outline" onClick={() => setConfirmDelete(null)}>{tc("cancel")}</Button>
        </div>
      </Modal>
    </div>
  );
}

export function BanksLoading() {
  return (
    <div className="space-y-3">
      {[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 rounded-2xl" />)}
    </div>
  );
}

export function ErrorCard({ onRetry }: { onRetry: () => void }) {
  const tc = useTranslations("common");
  return (
    <Card>
      <CardContent className="space-y-3 py-6 text-center">
        <p className="text-sm text-muted-foreground">{tc("connectionError")}</p>
        <Button variant="outline" onClick={onRetry}>{tc("tryAgain")}</Button>
      </CardContent>
    </Card>
  );
}
