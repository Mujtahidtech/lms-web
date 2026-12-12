"use client";
import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ArrowRight, Building, CheckCircle2, UserRound } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input } from "@/src/shared/ui";
import { createPlatformTenant, type CreatePlatformTenantBody } from "@/src/entities/platform";
import { fetchPlans } from "@/src/entities/payment";
import { CredentialsHandover } from "@/src/widgets/credentials-handover";
import { useAdminError } from "./admin-bits";

const SUBDOMAIN_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const EMPTY = {
  type: "center" as "center" | "solo",
  name: "",
  address: "",
  subdomain: "",
  ownerName: "",
  ownerMobile: "",
  ownerEmail: "",
  planId: "",
  trialDays: "",
};

/**
 * Admin onboarding: create an ACTIVE center / independent-teacher account
 * with its owner in one step, then hand the owner their login details
 * (link + one-time password + ready welcome message).
 */
export function AdminNewTenantPage() {
  const t = useTranslations("admin");
  const tc = useTranslations("common");
  const qc = useQueryClient();
  const adminError = useAdminError();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const plansQ = useQuery({ queryKey: ["billing", "plans"], queryFn: fetchPlans, retry: false });

  const set = <K extends keyof typeof EMPTY>(key: K, value: (typeof EMPTY)[K]) => setForm((f) => ({ ...f, [key]: value }));

  const create = useMutation({
    mutationFn: () => {
      const body: CreatePlatformTenantBody = {
        type: form.type,
        name: form.name.trim(),
        address: form.address.trim() || undefined,
        subdomain: form.subdomain.trim() || undefined,
        owner_name: form.ownerName.trim(),
        owner_mobile: form.ownerMobile.trim(),
        owner_email: form.ownerEmail.trim() || undefined,
        plan_id: form.planId || undefined,
        trial_days: form.planId && form.trialDays ? Number(form.trialDays) : undefined,
      };
      return createPlatformTenant(body);
    },
    onSuccess: () => {
      setError(null);
      qc.invalidateQueries({ queryKey: ["platform", "tenants"] });
      qc.invalidateQueries({ queryKey: ["platform", "dashboard"] });
    },
    onError: (e) => setError(adminError(e)),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (form.subdomain && !SUBDOMAIN_RE.test(form.subdomain.trim())) return setError(t("subdomainHint"));
    create.mutate();
  };

  const result = create.data;
  if (result) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center gap-3">
          <CheckCircle2 className="h-8 w-8 text-accent-teal" aria-hidden />
          <h1 className="text-2xl font-bold">{t("created", { name: result.tenant.name })}</h1>
        </div>
        <Card>
          <CardContent className="pt-6">
            {result.credentials ? (
              <CredentialsHandover name={result.owner.name} credentials={result.credentials} placeName={result.tenant.name} kind="owner" />
            ) : (
              <p className="text-sm">{t("ownerExisting", { name: result.owner.name })}</p>
            )}
          </CardContent>
        </Card>
        <div className="flex flex-wrap gap-2">
          <Link href={`/admin/tenants/${result.tenant.id}`}><Button>{t("goToTenant")}</Button></Link>
          <Button variant="outline" onClick={() => { create.reset(); setForm(EMPTY); }}>{t("createAnother")}</Button>
        </div>
      </div>
    );
  }

  const field = "mb-1.5 block text-sm font-semibold";
  const select = "min-h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm outline-none focus:border-primary";

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href="/admin/tenants" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowRight className="h-4 w-4 ltr:rotate-180" aria-hidden /> {t("backToTenants")}
        </Link>
        <h1 className="mt-2 text-2xl font-bold">{t("newTenantTitle")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("newTenantSubtitle")}</p>
      </div>

      <form className="space-y-6" onSubmit={submit} noValidate>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Building className="h-5 w-5" aria-hidden /> {t("tenantSection")}</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <span className={field}>{t("fieldType")}</span>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={t("fieldType")}>
                {(["center", "solo"] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    role="radio"
                    aria-checked={form.type === type}
                    onClick={() => set("type", type)}
                    className={`min-h-11 rounded-lg border px-3 text-sm font-semibold transition-colors ${form.type === type ? "border-primary bg-primary/10 text-primary" : "border-border hover:bg-background"}`}
                  >
                    {t(`tenantType.${type}`)}
                  </button>
                ))}
              </div>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="nt-name" className={field}>{t("fieldName")}</label>
              <Input id="nt-name" value={form.name} onChange={(e) => set("name", e.target.value)} required />
            </div>
            <div>
              <label htmlFor="nt-subdomain" className={field}>{t("fieldSubdomain")}</label>
              <Input id="nt-subdomain" dir="ltr" value={form.subdomain} onChange={(e) => set("subdomain", e.target.value.toLowerCase())} aria-describedby="nt-subdomain-hint" />
              <p id="nt-subdomain-hint" className="mt-1 text-xs text-muted-foreground">{t("subdomainHint")}</p>
            </div>
            <div>
              <label htmlFor="nt-address" className={field}>{t("fieldAddress")}</label>
              <Input id="nt-address" value={form.address} onChange={(e) => set("address", e.target.value)} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><UserRound className="h-5 w-5" aria-hidden /> {t("ownerSection")}</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="nt-owner-name" className={field}>{t("ownerName")}</label>
              <Input id="nt-owner-name" value={form.ownerName} onChange={(e) => set("ownerName", e.target.value)} required />
            </div>
            <div>
              <label htmlFor="nt-owner-mobile" className={field}>{t("ownerMobile")}</label>
              <Input id="nt-owner-mobile" dir="ltr" inputMode="tel" value={form.ownerMobile} onChange={(e) => set("ownerMobile", e.target.value)} required />
            </div>
            <div>
              <label htmlFor="nt-owner-email" className={field}>{t("ownerEmail")}</label>
              <Input id="nt-owner-email" dir="ltr" type="email" value={form.ownerEmail} onChange={(e) => set("ownerEmail", e.target.value)} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>{t("planSection")}</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="nt-plan" className={field}>{t("fieldPlan")}</label>
              <select id="nt-plan" className={select} value={form.planId} onChange={(e) => set("planId", e.target.value)}>
                <option value="">{t("noPlanOption")}</option>
                {(plansQ.data?.plans ?? []).filter((p) => p.is_active).map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="nt-trial" className={field}>{t("fieldTrialDays")}</label>
              <Input id="nt-trial" type="number" min={1} max={365} dir="ltr" disabled={!form.planId} value={form.trialDays} onChange={(e) => set("trialDays", e.target.value)} aria-describedby="nt-trial-hint" />
              <p id="nt-trial-hint" className="mt-1 text-xs text-muted-foreground">{t("trialHint")}</p>
            </div>
          </CardContent>
        </Card>

        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{error}</p>}
        <Button type="submit" size="lg" className="w-full" disabled={create.isPending || !form.name.trim() || !form.ownerName.trim() || !form.ownerMobile.trim()}>
          {create.isPending ? tc("loading") : t("createTenant")}
        </Button>
      </form>
    </div>
  );
}
