"use client";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Skeleton } from "@/src/shared/ui";
import { useSessionStore } from "@/src/shared/lib/store";
import { useShell } from "@/src/widgets/app-shell";
import { fetchTenantSettings, updateTenantSettings } from "@/src/entities/tenant";
import { fetchProfile, updateProfile } from "@/src/entities/user";
import { ChangePasswordCard } from "@/src/features/auth";

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{label}</label>
      {children}
    </div>
  );
}

export function SettingsPage() {
  const t = useTranslations("settings");
  const tc = useTranslations("common");
  const { current, role } = useShell();
  const tenantId = useSessionStore((s) => s.tenantId);
  const qc = useQueryClient();
  const isOwner = role === "owner" || role === "independent";

  // --- tenant settings ---
  const settingsQ = useQuery({ queryKey: ["tenancy", "settings", tenantId], queryFn: fetchTenantSettings, retry: false, enabled: !!current });
  const [primary, setPrimary] = useState("");
  const [secondary, setSecondary] = useState("");
  const [allowCalls, setAllowCalls] = useState(false);
  const [deviceLimit, setDeviceLimit] = useState(1);
  const [tenantMsg, setTenantMsg] = useState<string | null>(null);
  const [tenantErr, setTenantErr] = useState<string | null>(null);

  useEffect(() => {
    const s = settingsQ.data?.settings;
    if (s) {
      setPrimary(s.primary_color ?? "#5145E3");
      setSecondary(s.secondary_color ?? "#0FB5A6");
      setAllowCalls(!!s.allow_student_calls);
      setDeviceLimit(s.student_device_limit ?? 1);
    }
  }, [settingsQ.data]);

  const tenantMut = useMutation({
    mutationFn: () => updateTenantSettings({
      primary_color: primary || null, secondary_color: secondary || null,
      allow_student_calls: allowCalls, student_device_limit: deviceLimit,
    }),
    onSuccess: () => { setTenantMsg(t("saved")); setTenantErr(null); qc.invalidateQueries({ queryKey: ["tenancy", "settings"] }); },
    onError: (e: { message?: string }) => { setTenantErr(e?.message ?? tc("serverError")); setTenantMsg(null); },
  });

  // --- profile ---
  const profileQ = useQuery({ queryKey: ["profile"], queryFn: fetchProfile, retry: false });
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [governorate, setGovernorate] = useState("");
  const [gradeLevel, setGradeLevel] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  useEffect(() => {
    const p = profileQ.data?.profile;
    if (p) {
      setName(p.name ?? ""); setEmail(p.email ?? ""); setGovernorate(p.governorate ?? "");
      setGradeLevel(p.grade_level ?? ""); setAvatarUrl(p.avatar_url ?? ""); setBirthDate(p.birth_date ?? "");
    }
  }, [profileQ.data]);

  const profileMut = useMutation({
    mutationFn: () => updateProfile({
      name: name.trim(), email: email.trim() || null, governorate: governorate.trim() || null,
      grade_level: gradeLevel.trim() || null, avatar_url: avatarUrl.trim() || null, birth_date: birthDate || null,
    }),
    onSuccess: () => { setProfileMsg(t("saved")); setProfileErr(null); qc.invalidateQueries({ queryKey: ["profile"] }); qc.invalidateQueries({ queryKey: ["identity", "me"] }); },
    onError: (e: { message?: string }) => { setProfileErr(e?.message ?? tc("serverError")); setProfileMsg(null); },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>

      {current && (
        <Card>
          <CardHeader><CardTitle>{t("tenantTitle")}</CardTitle></CardHeader>
          <CardContent className="space-y-5">
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div className="flex justify-between gap-4 rounded-lg border border-border px-3 py-2.5">
                <dt className="text-muted-foreground">{t("tenantName")}</dt><dd className="font-semibold">{current.name}</dd>
              </div>
              <div className="flex justify-between gap-4 rounded-lg border border-border px-3 py-2.5">
                <dt className="text-muted-foreground">{t("tenantStatus")}</dt>
                <dd><Badge variant={current.status === "active" ? "teal" : "primary"}>{current.status}</Badge></dd>
              </div>
              <div className="flex justify-between gap-4 rounded-lg border border-border px-3 py-2.5">
                <dt className="text-muted-foreground">{t("tenantLogo")}</dt>
                <dd className="max-w-56 truncate font-semibold" dir="ltr">{current.logo ?? "—"}</dd>
              </div>
              <div className="flex justify-between gap-4 rounded-lg border border-border px-3 py-2.5">
                <dt className="text-muted-foreground">{t("tenantType")}</dt><dd className="font-semibold">{current.type}</dd>
              </div>
            </dl>
            <p className="text-xs text-muted-foreground">{t("tenantIdentityNote")}</p>

            {settingsQ.isLoading ? <Skeleton className="h-24 w-full" /> : settingsQ.isError ? (
              <p className="text-sm text-muted-foreground">{t("settingsError")}</p>
            ) : (
              <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); tenantMut.mutate(); }}>
                <Field id="set-primary" label={t("primaryColor")}>
                  <span className="flex items-center gap-2">
                    <input id="set-primary" type="color" value={primary || "#5145E3"} onChange={(e) => setPrimary(e.target.value)} disabled={!isOwner} className="h-10 w-14 rounded-lg border border-border bg-surface p-1" />
                    <Input value={primary} onChange={(e) => setPrimary(e.target.value)} dir="ltr" disabled={!isOwner} />
                  </span>
                </Field>
                <Field id="set-secondary" label={t("secondaryColor")}>
                  <span className="flex items-center gap-2">
                    <input id="set-secondary" type="color" value={secondary || "#0FB5A6"} onChange={(e) => setSecondary(e.target.value)} disabled={!isOwner} className="h-10 w-14 rounded-lg border border-border bg-surface p-1" />
                    <Input value={secondary} onChange={(e) => setSecondary(e.target.value)} dir="ltr" disabled={!isOwner} />
                  </span>
                </Field>
                <div className="flex items-center gap-3">
                  <input id="set-calls" type="checkbox" checked={allowCalls} onChange={(e) => setAllowCalls(e.target.checked)} disabled={!isOwner} className="h-5 w-5 accent-primary" />
                  <label htmlFor="set-calls" className="text-sm font-semibold">{t("allowStudentCalls")}</label>
                </div>
                <Field id="set-devices" label={t("deviceLimit")}>
                  <Input id="set-devices" type="number" min={1} max={10} value={deviceLimit} onChange={(e) => setDeviceLimit(Number(e.target.value) || 1)} disabled={!isOwner} />
                </Field>
                <div className="sm:col-span-2">
                  {tenantMsg && <p className="mb-3 text-sm text-accent-teal" role="status">{tenantMsg}</p>}
                  {tenantErr && <p className="mb-3 text-sm text-accent-live" role="alert">{tenantErr}</p>}
                  {!isOwner && <p className="mb-3 text-xs text-muted-foreground">{t("ownerOnly")}</p>}
                  <Button type="submit" disabled={!isOwner || tenantMut.isPending}>{tenantMut.isPending ? tc("loading") : tc("save")}</Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>{t("profileTitle")}</CardTitle></CardHeader>
        <CardContent>
          {profileQ.isLoading ? <Skeleton className="h-40 w-full" /> : profileQ.isError ? (
            <p className="text-sm text-muted-foreground">{t("settingsError")}</p>
          ) : (
            <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); if (name.trim()) profileMut.mutate(); }}>
              <Field id="pf-name" label={t("name")}><Input id="pf-name" value={name} onChange={(e) => setName(e.target.value)} required /></Field>
              <Field id="pf-mobile" label={t("mobile")}>
                <Input id="pf-mobile" value={profileQ.data?.profile.mobile ?? ""} dir="ltr" disabled aria-describedby="pf-mobile-note" />
              </Field>
              <Field id="pf-email" label={t("email")}><Input id="pf-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} dir="ltr" /></Field>
              <Field id="pf-gov" label={t("governorate")}><Input id="pf-gov" value={governorate} onChange={(e) => setGovernorate(e.target.value)} /></Field>
              <Field id="pf-grade" label={t("gradeLevel")}><Input id="pf-grade" value={gradeLevel} onChange={(e) => setGradeLevel(e.target.value)} /></Field>
              <Field id="pf-birth" label={t("birthDate")}><Input id="pf-birth" type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} /></Field>
              <div className="sm:col-span-2">
                <Field id="pf-avatar" label={t("avatarUrl")}><Input id="pf-avatar" value={avatarUrl} onChange={(e) => setAvatarUrl(e.target.value)} dir="ltr" placeholder="https://…" /></Field>
              </div>
              <div className="sm:col-span-2">
                {profileQ.data?.profile.student_code && (
                  <p className="mb-3 text-sm text-muted-foreground">{t("studentCode")}: <span className="font-bold" dir="ltr">{profileQ.data.profile.student_code}</span></p>
                )}
                {profileMsg && <p className="mb-3 text-sm text-accent-teal" role="status">{profileMsg}</p>}
                {profileErr && <p className="mb-3 text-sm text-accent-live" role="alert">{profileErr}</p>}
                <Button type="submit" disabled={profileMut.isPending}>{profileMut.isPending ? tc("loading") : tc("save")}</Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
      <ChangePasswordCard />
    </div>
  );
}
