"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Pencil, Plus, Trash2, Users } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Modal } from "@/src/shared/ui";
import { useSessionStore } from "@/src/shared/lib/store";
import { useShell } from "@/src/widgets/app-shell";
import { DataTable, type DataColumn } from "@/src/widgets/data-table";
import { fetchMembers } from "@/src/entities/tenant";
import {
  addGroupMembers, createGroup, deleteGroup, fetchGroup, fetchGroups, removeGroupMember, updateGroup, type Group,
} from "@/src/entities/course";

export function GroupsPage() {
  const t = useTranslations("groups");
  const tc = useTranslations("common");
  const { isStaff } = useShell();
  const tenantId = useSessionStore((s) => s.tenantId);
  const qc = useQueryClient();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Group | null>(null);
  const [name, setName] = useState("");
  const [grade, setGrade] = useState("");
  const [schedule, setSchedule] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Group | null>(null);
  const [addUserId, setAddUserId] = useState("");

  const q = useQuery({ queryKey: ["academics", "groups", tenantId], queryFn: fetchGroups, retry: false });
  const groups = q.data?.groups ?? [];
  const membersQ = useQuery({ queryKey: ["tenancy", "members", tenantId], queryFn: fetchMembers, retry: false });
  const students = (membersQ.data?.members ?? []).filter((m) => m.role === "student");
  const detailQ = useQuery({
    queryKey: ["academics", "group", selected?.id],
    queryFn: () => fetchGroup(selected!.id),
    enabled: !!selected,
    retry: false,
  });
  const groupMembers = detailQ.data?.group.members ?? [];

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["academics", "groups"] });
    qc.invalidateQueries({ queryKey: ["academics", "group"] });
  };

  const saveMut = useMutation({
    mutationFn: () => editing
      ? updateGroup(editing.id, { name: name.trim(), grade_level: grade.trim() || null, schedule: schedule.trim() || null })
      : createGroup({ name: name.trim(), grade_level: grade.trim() || undefined, schedule: schedule.trim() || undefined }),
    onSuccess: () => { setFormOpen(false); setEditing(null); setFormError(null); invalidate(); },
    onError: (e: { message?: string }) => setFormError(e?.message ?? tc("serverError")),
  });
  const delMut = useMutation({
    mutationFn: (g: Group) => deleteGroup(g.id),
    onSuccess: (_r, g) => { if (selected?.id === g.id) setSelected(null); invalidate(); },
  });
  const addMut = useMutation({
    mutationFn: () => addGroupMembers(selected!.id, [addUserId]),
    onSuccess: () => { setAddUserId(""); invalidate(); },
    onError: (e: { message?: string }) => setFormError(e?.message ?? tc("serverError")),
  });
  const removeMut = useMutation({
    mutationFn: (userId: string) => removeGroupMember(selected!.id, userId),
    onSuccess: invalidate,
  });

  const openCreate = () => { setEditing(null); setName(""); setGrade(""); setSchedule(""); setFormError(null); setFormOpen(true); };
  const openEdit = (g: Group) => { setEditing(g); setName(g.name); setGrade(g.grade_level ?? ""); setSchedule(g.schedule ?? ""); setFormError(null); setFormOpen(true); };

  const columns: DataColumn<Group>[] = [
    { key: "name", header: t("colName"), render: (g) => <span className="font-semibold">{g.name}</span>, sortValue: (g) => g.name, searchValue: (g) => g.name },
    { key: "grade", header: t("colGrade"), render: (g) => g.grade_level ?? "—", searchValue: (g) => g.grade_level ?? "" },
    { key: "schedule", header: t("colSchedule"), render: (g) => g.schedule ?? "—", searchValue: (g) => g.schedule ?? "" },
    { key: "count", header: t("colMembers"), render: (g) => g.members_count, sortValue: (g) => g.members_count },
    {
      key: "actions", header: t("colActions"),
      render: (g) => (
        <span className="flex flex-wrap gap-1.5">
          <Button size="sm" variant="outline" onClick={() => setSelected(g)}>
            <Users className="h-3.5 w-3.5" aria-hidden /> {t("manageMembers")}
          </Button>
          {isStaff && (
            <>
              <Button size="sm" variant="outline" onClick={() => openEdit(g)} aria-label={`${t("edit")} ${g.name}`}>
                <Pencil className="h-3.5 w-3.5" aria-hidden />
              </Button>
              <Button size="sm" variant="outline" className="text-accent-live" aria-label={`${t("delete")} ${g.name}`}
                onClick={() => { if (window.confirm(t("deleteConfirm", { name: g.name }))) delMut.mutate(g); }}>
                <Trash2 className="h-3.5 w-3.5" aria-hidden />
              </Button>
            </>
          )}
        </span>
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
        {isStaff && (
          <Button className="ms-auto" onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden /> {t("create")}
          </Button>
        )}
      </div>

      <DataTable columns={columns} rows={groups} loading={q.isLoading} error={q.isError} onRetry={() => q.refetch()} emptyText={t("empty")} searchPlaceholder={t("search")} />

      {selected && (
        <Card>
          <CardHeader>
            <CardTitle>{t("membersOf", { name: selected.name })}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {detailQ.isLoading ? <p className="text-sm text-muted-foreground">{tc("loading")}</p> : detailQ.isError ? (
              <p className="text-sm text-muted-foreground">{t("membersError")}</p>
            ) : groupMembers.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("noMembers")}</p>
            ) : (
              <ul className="divide-y divide-border">
                {groupMembers.map((m) => (
                  <li key={m.id} className="flex items-center gap-3 py-2.5">
                    <span className="font-semibold">{m.name ?? "—"}</span>
                    <span className="text-sm text-muted-foreground" dir="ltr">{m.mobile ?? ""}</span>
                    {isStaff && (
                      <Button size="sm" variant="outline" className="ms-auto text-accent-live" onClick={() => removeMut.mutate(m.student_user_id)}>
                        {t("removeMember")}
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {isStaff && (
              <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (addUserId) addMut.mutate(); }}>
                <div className="min-w-56 flex-1">
                  <label htmlFor="gm-student" className="mb-1.5 block text-sm font-semibold">{t("addMemberLabel")}</label>
                  <select id="gm-student" value={addUserId} onChange={(e) => setAddUserId(e.target.value)} className="min-h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm">
                    <option value="">{t("chooseStudent")}</option>
                    {students.filter((s) => !groupMembers.some((m) => m.student_user_id === s.user_id)).map((s) => (
                      <option key={s.user_id} value={s.user_id}>{s.name ?? s.mobile ?? s.user_id}</option>
                    ))}
                  </select>
                </div>
                <Button type="submit" disabled={!addUserId || addMut.isPending}>{t("addMember")}</Button>
              </form>
            )}
            {formError && <p className="text-sm text-accent-live" role="alert">{formError}</p>}
          </CardContent>
        </Card>
      )}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? t("editTitle") : t("createTitle")}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (name.trim()) saveMut.mutate(); }}>
          <div>
            <label htmlFor="gr-name" className="mb-1.5 block text-sm font-semibold">{t("colName")}</label>
            <Input id="gr-name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div>
            <label htmlFor="gr-grade" className="mb-1.5 block text-sm font-semibold">{t("colGrade")}</label>
            <Input id="gr-grade" value={grade} onChange={(e) => setGrade(e.target.value)} />
          </div>
          <div>
            <label htmlFor="gr-schedule" className="mb-1.5 block text-sm font-semibold">{t("colSchedule")}</label>
            <Input id="gr-schedule" value={schedule} onChange={(e) => setSchedule(e.target.value)} placeholder={t("schedulePlaceholder")} />
          </div>
          {formError && <p className="text-sm text-accent-live" role="alert">{formError}</p>}
          <div className="flex gap-2">
            <Button type="submit" disabled={saveMut.isPending}>{saveMut.isPending ? tc("loading") : tc("save")}</Button>
            <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>{tc("cancel")}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
