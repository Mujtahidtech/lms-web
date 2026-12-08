"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { UserPlus, Users } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input } from "@/src/shared/ui";
import { useSessionStore } from "@/src/shared/lib/store";
import { DataTable, type DataColumn } from "@/src/widgets/data-table";
import { fetchMembers } from "@/src/entities/tenant";
import {
  cancelEnrollment, enrollGroupInCourse, enrollStudentInCourse, fetchCourseStudents, fetchGroups,
  type CourseStudent,
} from "@/src/entities/course";
import { ProgressBar } from "./course-bits";

const selectCls = "min-h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm";

export function CourseStudentsTab({ courseId }: { courseId: string }) {
  const t = useTranslations("courses");
  const tc = useTranslations("common");
  const tenantId = useSessionStore((s) => s.tenantId);
  const qc = useQueryClient();

  const [studentId, setStudentId] = useState("");
  const [groupId, setGroupId] = useState("");
  const [expires, setExpires] = useState("");
  const [groupExpires, setGroupExpires] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const q = useQuery({
    queryKey: ["academics", "course-students", courseId, tenantId],
    queryFn: () => fetchCourseStudents(courseId),
    retry: false,
  });
  const rows = q.data?.students ?? [];
  const membersQ = useQuery({ queryKey: ["tenancy", "members", tenantId], queryFn: fetchMembers, retry: false });
  const students = (membersQ.data?.members ?? []).filter((m) => m.role === "student");
  const groupsQ = useQuery({ queryKey: ["academics", "groups", tenantId], queryFn: fetchGroups, retry: false });
  const groups = groupsQ.data?.groups ?? [];
  const enrolledIds = new Set(rows.filter((r) => r.status === "active").map((r) => r.student_user_id));

  const invalidate = () => qc.invalidateQueries({ queryKey: ["academics", "course-students", courseId] });
  const onErr = (e: { message?: string }) => { setNotice(null); setError(e?.message ?? tc("serverError")); };

  const enrollMut = useMutation({
    mutationFn: () => enrollStudentInCourse(courseId, { student_user_id: studentId, expires_at: expires ? new Date(expires).toISOString() : null }),
    onSuccess: () => { setStudentId(""); setError(null); setNotice(null); invalidate(); },
    onError: onErr,
  });
  const groupMut = useMutation({
    mutationFn: () => enrollGroupInCourse(courseId, { group_id: groupId, expires_at: groupExpires ? new Date(groupExpires).toISOString() : null }),
    onSuccess: (res) => { setError(null); setNotice(t("enroll.groupEnrolled", { count: res.enrolled_count })); invalidate(); },
    onError: onErr,
  });
  const cancelMut = useMutation({
    mutationFn: (row: CourseStudent) => cancelEnrollment(row.id),
    onSuccess: invalidate,
    onError: onErr,
  });

  const columns: DataColumn<CourseStudent>[] = [
    {
      key: "student", header: t("enroll.colStudent"), sortValue: (r) => r.student?.name ?? "", searchValue: (r) => `${r.student?.name ?? ""} ${r.student?.mobile ?? ""}`,
      render: (r) => (
        <span>
          <span className="font-semibold">{r.student?.name ?? "—"}</span>
          <span className="block text-xs font-normal text-muted-foreground" dir="ltr">{r.student?.mobile ?? ""}</span>
        </span>
      ),
    },
    { key: "source", header: t("enroll.colSource"), render: (r) => t(`enroll.source.${r.source}` as "enroll.source.manual") },
    {
      key: "status", header: t("enroll.colStatus"),
      render: (r) => r.status === "active"
        ? <Badge variant="teal">{t("enroll.statusActive")}</Badge>
        : <Badge variant="outline">{r.status === "cancelled" ? t("enroll.statusCancelled") : t("enroll.statusExpired")}</Badge>,
    },
    {
      key: "progress", header: t("enroll.colProgress"),
      render: (r) => (
        <span className="block min-w-28">
          <ProgressBar percentage={r.progress?.percentage ?? 0} />
          <span className="mt-1 block text-xs text-muted-foreground">
            {r.progress?.completed_lessons ?? 0}/{r.progress?.total_lessons ?? 0} — {Math.round(r.progress?.percentage ?? 0)}%
          </span>
        </span>
      ),
    },
    { key: "expires", header: t("enroll.colExpires"), render: (r) => (r.expires_at ? new Date(r.expires_at).toLocaleDateString("ar-EG") : t("enroll.never")) },
    {
      key: "actions", header: t("colActions"),
      render: (r) => r.status === "active" ? (
        <Button size="sm" variant="outline" className="text-accent-live"
          onClick={() => { if (window.confirm(t("enroll.cancelConfirm", { name: r.student?.name ?? "" }))) cancelMut.mutate(r); }}>
          {t("enroll.cancel")}
        </Button>
      ) : null,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserPlus className="h-4 w-4 text-primary" aria-hidden /> {t("enroll.addStudent")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (studentId) enrollMut.mutate(); }}>
              <div>
                <label htmlFor="enroll-student" className="mb-1.5 block text-sm font-semibold">{t("enroll.chooseStudent")}</label>
                <select id="enroll-student" value={studentId} onChange={(e) => setStudentId(e.target.value)} className={selectCls}>
                  <option value="">{t("enroll.chooseStudent")}</option>
                  {students.filter((s) => !enrolledIds.has(s.user_id)).map((s) => (
                    <option key={s.user_id} value={s.user_id}>{s.name ?? s.mobile ?? s.user_id}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="enroll-expires" className="mb-1.5 block text-sm font-semibold">{t("enroll.expiresLabel")}</label>
                <Input id="enroll-expires" type="datetime-local" value={expires} onChange={(e) => setExpires(e.target.value)} dir="ltr" />
              </div>
              <Button type="submit" disabled={!studentId || enrollMut.isPending}>{t("enroll.enrollBtn")}</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="h-4 w-4 text-primary" aria-hidden /> {t("enroll.addGroup")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (groupId) groupMut.mutate(); }}>
              <div>
                <label htmlFor="enroll-group" className="mb-1.5 block text-sm font-semibold">{t("enroll.chooseGroup")}</label>
                <select id="enroll-group" value={groupId} onChange={(e) => setGroupId(e.target.value)} className={selectCls}>
                  <option value="">{t("enroll.chooseGroup")}</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>{g.name} ({g.members_count})</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="enroll-group-expires" className="mb-1.5 block text-sm font-semibold">{t("enroll.expiresLabel")}</label>
                <Input id="enroll-group-expires" type="datetime-local" value={groupExpires} onChange={(e) => setGroupExpires(e.target.value)} dir="ltr" />
              </div>
              <Button type="submit" disabled={!groupId || groupMut.isPending}>{t("enroll.enrollBtn")}</Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {error && <p className="text-sm text-accent-live" role="alert">{error}</p>}
      {notice && <p className="text-sm font-semibold text-accent-teal" role="status">{notice}</p>}

      <h2 className="text-lg font-bold">{t("enroll.title")}</h2>
      <DataTable columns={columns} rows={rows} loading={q.isLoading} error={q.isError} onRetry={() => q.refetch()} emptyText={t("enroll.empty")} searchPlaceholder={t("search")} />
    </div>
  );
}
