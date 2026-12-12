"use client";
import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { FileUp, KeyRound, UserPlus } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Modal } from "@/src/shared/ui";
import { useSessionStore } from "@/src/shared/lib/store";
import { useShell } from "@/src/widgets/app-shell";
import { DataTable, type DataColumn } from "@/src/widgets/data-table";
import { addStudentMember, fetchMembers, resetStudentCredentials, type IssuedCredentials, type TenantMember } from "@/src/entities/tenant";
import { CredentialsHandover } from "@/src/widgets/credentials-handover";
import { importConfirm, importPreview, type ImportPreview, type ImportResult } from "@/src/entities/course";

export function StudentsPage() {
  const t = useTranslations("students");
  const tc = useTranslations("common");
  const { isManager, isStaff, current } = useShell();
  const tenantId = useSessionStore((s) => s.tenantId);
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  // Login details to hand over (new student or reset) / existing-account notice.
  const [issued, setIssued] = useState<{ name: string; credentials: IssuedCredentials | null } | null>(null);
  const [resetTarget, setResetTarget] = useState<TenantMember | null>(null);

  const [csv, setCsv] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const q = useQuery({ queryKey: ["tenancy", "members", tenantId], queryFn: fetchMembers, retry: false });
  const students = (q.data?.members ?? []).filter((m) => m.role === "student");
  const canManage = isManager || isStaff;

  const addMut = useMutation({
    mutationFn: () => addStudentMember({ name: name.trim(), mobile: mobile.trim(), email: email.trim() || undefined }),
    onSuccess: (res) => {
      setAddOpen(false); setName(""); setMobile(""); setEmail(""); setFormError(null);
      setIssued({ name: res.member.name, credentials: res.credentials });
      qc.invalidateQueries({ queryKey: ["tenancy", "members"] });
    },
    onError: (e: { message?: string }) => setFormError(e?.message ?? tc("serverError")),
  });

  const resetMut = useMutation({
    mutationFn: (m: TenantMember) => resetStudentCredentials(m.user_id),
    onSuccess: (res, m) => {
      setResetTarget(null);
      setIssued({ name: m.name ?? m.mobile ?? "", credentials: res.credentials });
    },
  });

  const previewMut = useMutation({
    mutationFn: () => importPreview(csv ?? ""),
    onSuccess: (res) => { setPreview(res); setResult(null); setImportError(null); },
    onError: (e: { message?: string }) => setImportError(e?.message ?? tc("serverError")),
  });
  const confirmMut = useMutation({
    mutationFn: () => importConfirm(csv ?? ""),
    onSuccess: (res) => {
      setResult(res); setPreview(null);
      qc.invalidateQueries({ queryKey: ["tenancy", "members"] });
    },
    onError: (e: { message?: string }) => setImportError(e?.message ?? tc("serverError")),
  });

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setFileName(f.name);
    setCsv(await f.text());
    setPreview(null); setResult(null); setImportError(null);
  };

  const columns: DataColumn<TenantMember>[] = [
    { key: "name", header: t("colName"), render: (m) => <span className="font-semibold">{m.name ?? "—"}</span>, sortValue: (m) => m.name ?? "", searchValue: (m) => m.name ?? "" },
    { key: "mobile", header: t("colMobile"), render: (m) => <span dir="ltr">{m.mobile ?? "—"}</span>, searchValue: (m) => m.mobile ?? "" },
    { key: "role", header: t("colRole"), render: () => <Badge variant="teal">{t("studentBadge")}</Badge> },
    ...(canManage
      ? [{
          key: "actions",
          header: t("colActions"),
          render: (m: TenantMember) => (
            <Button size="sm" variant="outline" onClick={() => { resetMut.reset(); setResetTarget(m); }}>
              <KeyRound className="h-4 w-4" aria-hidden /> {t("resetCredentials")}
            </Button>
          ),
        } satisfies DataColumn<TenantMember>]
      : []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t("title")}</h1>
          <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>
        {canManage && (
          <span className="ms-auto flex gap-2">
            <Button variant="outline" onClick={() => fileRef.current?.click()}>
              <FileUp className="h-4 w-4" aria-hidden /> {t("importCsv")}
            </Button>
            <Button onClick={() => { setAddOpen(true); setFormError(null); }}>
              <UserPlus className="h-4 w-4" aria-hidden /> {t("add")}
            </Button>
          </span>
        )}
      </div>
      <input ref={fileRef} type="file" accept=".csv,text/csv,text/plain" className="hidden" aria-hidden onChange={(e) => onFile(e.target.files?.[0])} />

      <DataTable columns={columns} rows={students} loading={q.isLoading} error={q.isError} onRetry={() => q.refetch()} emptyText={t("empty")} searchPlaceholder={t("search")} />

      {canManage && csv !== null && (
        <Card>
          <CardHeader>
            <CardTitle>{t("importTitle")}</CardTitle>
            <p className="text-sm text-muted-foreground">{t("importHint")} {fileName && <span dir="ltr">({fileName})</span>}</p>
          </CardHeader>
          <CardContent className="space-y-4">
            {!preview && !result && (
              <Button onClick={() => previewMut.mutate()} disabled={previewMut.isPending}>
                {previewMut.isPending ? tc("loading") : t("previewBtn")}
              </Button>
            )}
            {importError && <p className="text-sm text-accent-live" role="alert">{importError}</p>}

            {preview && (
              <div className="space-y-4">
                <p className="text-sm">
                  {t("previewSummary", { valid: preview.valid_count, errors: preview.error_count })}
                </p>
                {preview.valid_rows.length > 0 && (
                  <div className="overflow-x-auto rounded-lg border border-border">
                    <table className="w-full text-sm">
                      <thead><tr className="border-b border-border text-start">
                        <th className="px-3 py-2">{t("colName")}</th><th className="px-3 py-2">{t("colMobile")}</th><th className="px-3 py-2">{t("colGrade")}</th>
                      </tr></thead>
                      <tbody>
                        {preview.valid_rows.map((r, i) => (
                          <tr key={i} className="border-b border-border last:border-0">
                            <td className="px-3 py-2">{r.name}</td><td className="px-3 py-2" dir="ltr">{r.mobile}</td><td className="px-3 py-2">{r.grade_level ?? "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {preview.errors.length > 0 && (
                  <div className="overflow-x-auto rounded-lg border border-accent-live/40">
                    <table className="w-full text-sm">
                      <thead><tr className="border-b border-border text-start">
                        <th className="px-3 py-2">{t("colRow")}</th><th className="px-3 py-2">{t("colName")}</th><th className="px-3 py-2">{t("colMobile")}</th><th className="px-3 py-2">{t("colError")}</th>
                      </tr></thead>
                      <tbody>
                        {preview.errors.map((r) => (
                          <tr key={r.row} className="border-b border-border last:border-0">
                            <td className="px-3 py-2">{r.row}</td><td className="px-3 py-2">{r.name ?? "—"}</td>
                            <td className="px-3 py-2" dir="ltr">{r.mobile ?? "—"}</td>
                            <td className="px-3 py-2 text-accent-live">{r.errors.map((e) => t(`importError.${e}`)).join("، ")}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <div className="flex gap-2">
                  <Button onClick={() => confirmMut.mutate()} disabled={confirmMut.isPending || preview.valid_count === 0}>
                    {confirmMut.isPending ? tc("loading") : t("confirmBtn", { count: preview.valid_count })}
                  </Button>
                  <Button variant="outline" onClick={() => { setPreview(null); setCsv(null); }}>{tc("cancel")}</Button>
                </div>
              </div>
            )}

            {result && (
              <p className="text-sm text-accent-teal" role="status">
                {t("resultSummary", { created: result.created_users, linked: result.linked_existing_users, enrolled: result.enrolled, skipped: result.skipped_count })}
              </p>
            )}
          </CardContent>
        </Card>
      )}

      <Modal open={!!resetTarget} onClose={() => setResetTarget(null)} title={t("resetConfirmTitle")}>
        <div className="space-y-4">
          <p className="text-sm">{t("resetConfirm", { name: resetTarget?.name ?? "" })}</p>
          {resetMut.isError && <p className="text-sm text-accent-live" role="alert">{(resetMut.error as { message?: string })?.message ?? tc("serverError")}</p>}
          <div className="flex gap-2">
            <Button onClick={() => resetTarget && resetMut.mutate(resetTarget)} disabled={resetMut.isPending}>
              {resetMut.isPending ? tc("loading") : t("resetAction")}
            </Button>
            <Button variant="outline" onClick={() => setResetTarget(null)}>{tc("cancel")}</Button>
          </div>
        </div>
      </Modal>

      <Modal open={!!issued} onClose={() => setIssued(null)} title={issued?.credentials ? t("credentialsFor", { name: issued.name }) : t("credentialsTitle")}>
        {issued && (
          <div className="space-y-4">
            {issued.credentials ? (
              <CredentialsHandover name={issued.name} credentials={issued.credentials} placeName={current?.name ?? ""} kind="student" />
            ) : (
              <p className="text-sm">{t("existingAccount", { name: issued.name })}</p>
            )}
            <Button className="w-full" onClick={() => setIssued(null)}>{t("done")}</Button>
          </div>
        )}
      </Modal>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title={t("addTitle")}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (name.trim() && mobile.trim()) addMut.mutate(); }}>
          <div>
            <label htmlFor="st-name" className="mb-1.5 block text-sm font-semibold">{t("colName")}</label>
            <Input id="st-name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div>
            <label htmlFor="st-mobile" className="mb-1.5 block text-sm font-semibold">{t("colMobile")}</label>
            <Input id="st-mobile" value={mobile} onChange={(e) => setMobile(e.target.value)} dir="ltr" required />
          </div>
          <div>
            <label htmlFor="st-email" className="mb-1.5 block text-sm font-semibold">{t("emailOptional")}</label>
            <Input id="st-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} dir="ltr" />
          </div>
          {formError && <p className="text-sm text-accent-live" role="alert">{formError}</p>}
          <div className="flex gap-2">
            <Button type="submit" disabled={addMut.isPending}>{addMut.isPending ? tc("loading") : t("add")}</Button>
            <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>{tc("cancel")}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
