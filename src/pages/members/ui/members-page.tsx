"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { UserPlus } from "lucide-react";
import { Badge, Button, Card, CardContent, Input, Modal } from "@/src/shared/ui";
import { useSessionStore } from "@/src/shared/lib/store";
import { useShell } from "@/src/widgets/app-shell";
import { DataTable, type DataColumn } from "@/src/widgets/data-table";
import { fetchMembers, inviteMember, type TenantMember } from "@/src/entities/tenant";

export function MembersPage() {
  const t = useTranslations("members");
  const tc = useTranslations("common");
  const { isManager } = useShell();
  const tenantId = useSessionStore((s) => s.tenantId);
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [contact, setContact] = useState("");
  const [role, setRole] = useState("teacher");
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const q = useQuery({ queryKey: ["tenancy", "members", tenantId], queryFn: fetchMembers, retry: false });
  const members = q.data?.members ?? [];

  const invite = useMutation({
    mutationFn: () => {
      const isEmail = contact.includes("@");
      return inviteMember({ ...(isEmail ? { email: contact.trim() } : { mobile: contact.trim() }), role });
    },
    onSuccess: (res) => {
      setInviteLink(`${window.location.origin}/invite/accept?token=${res.invitation.token}`);
      setFormError(null);
      qc.invalidateQueries({ queryKey: ["tenancy", "members"] });
    },
    onError: (e: { message?: string }) => setFormError(e?.message ?? tc("serverError")),
  });

  const columns: DataColumn<TenantMember>[] = [
    { key: "name", header: t("colName"), render: (m) => <span className="font-semibold">{m.name ?? "—"}</span>, sortValue: (m) => m.name ?? "", searchValue: (m) => m.name ?? "" },
    { key: "mobile", header: t("colMobile"), render: (m) => <span dir="ltr">{m.mobile ?? "—"}</span>, searchValue: (m) => m.mobile ?? "" },
    {
      key: "role", header: t("colRole"),
      render: (m) => <Badge variant={m.role === "student" ? "outline" : "primary"}>{t(`role.${m.role}`)}</Badge>,
      sortValue: (m) => m.role, searchValue: (m) => m.role,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t("title")}</h1>
          <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>
        {isManager && (
          <Button className="ms-auto" onClick={() => { setOpen(true); setInviteLink(null); setFormError(null); }}>
            <UserPlus className="h-4 w-4" aria-hidden /> {t("invite")}
          </Button>
        )}
      </div>

      <DataTable
        columns={columns}
        rows={members}
        loading={q.isLoading}
        error={q.isError}
        onRetry={() => q.refetch()}
        emptyText={t("empty")}
        searchPlaceholder={t("search")}
      />

      <Modal open={open} onClose={() => setOpen(false)} title={t("inviteTitle")}>
        {inviteLink ? (
          <div className="space-y-3">
            <p className="text-sm text-accent-teal">{t("inviteCreated")}</p>
            <p className="break-all rounded-lg bg-background p-3 text-xs" dir="ltr">{inviteLink}</p>
            <p className="text-xs text-muted-foreground">{t("inviteLinkHint")}</p>
            <Button onClick={() => setOpen(false)}>{tc("cancel")}</Button>
          </div>
        ) : (
          <form
            className="space-y-4"
            onSubmit={(e) => { e.preventDefault(); if (contact.trim()) invite.mutate(); }}
          >
            <div>
              <label htmlFor="invite-contact" className="mb-1.5 block text-sm font-semibold">{t("contactLabel")}</label>
              <Input id="invite-contact" value={contact} onChange={(e) => setContact(e.target.value)} placeholder={t("contactPlaceholder")} required />
            </div>
            <div>
              <label htmlFor="invite-role" className="mb-1.5 block text-sm font-semibold">{t("colRole")}</label>
              <select id="invite-role" value={role} onChange={(e) => setRole(e.target.value)} className="min-h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm">
                {["manager", "teacher", "assistant", "student"].map((r) => (
                  <option key={r} value={r}>{t(`role.${r}`)}</option>
                ))}
              </select>
            </div>
            {formError && <p className="text-sm text-accent-live" role="alert">{formError}</p>}
            <div className="flex gap-2">
              <Button type="submit" disabled={invite.isPending}>{invite.isPending ? tc("loading") : t("sendInvite")}</Button>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>{tc("cancel")}</Button>
            </div>
          </form>
        )}
      </Modal>

      {!isManager && (
        <Card><CardContent className="py-4 text-sm text-muted-foreground">{t("readOnlyNote")}</CardContent></Card>
      )}
    </div>
  );
}
