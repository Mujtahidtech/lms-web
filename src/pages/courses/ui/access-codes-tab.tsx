"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Check, Copy, KeyRound } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input } from "@/src/shared/ui";
import { useSessionStore } from "@/src/shared/lib/store";
import { DataTable, type DataColumn } from "@/src/widgets/data-table";
import { disableAccessCode, fetchAccessCodes, generateAccessCodes, type AccessCode } from "@/src/entities/course";

export function AccessCodesTab({ courseId }: { courseId: string }) {
  const t = useTranslations("courses");
  const tc = useTranslations("common");
  const tenantId = useSessionStore((s) => s.tenantId);
  const qc = useQueryClient();

  const [count, setCount] = useState("10");
  const [maxUses, setMaxUses] = useState("1");
  const [expires, setExpires] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [generated, setGenerated] = useState<{ batch: string; codes: AccessCode[] } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const q = useQuery({
    queryKey: ["academics", "access-codes", courseId, tenantId],
    queryFn: () => fetchAccessCodes(courseId),
    retry: false,
  });
  const codes = q.data?.access_codes ?? [];

  const invalidate = () => qc.invalidateQueries({ queryKey: ["academics", "access-codes", courseId] });
  const genMut = useMutation({
    mutationFn: () => generateAccessCodes(courseId, {
      count: Math.max(1, Number(count) || 1),
      max_uses: Math.max(1, Number(maxUses) || 1),
      expires_at: expires ? new Date(expires).toISOString() : null,
    }),
    onSuccess: (res) => { setGenerated(res); setError(null); invalidate(); },
    onError: (e: { message?: string }) => setError(e?.message ?? tc("serverError")),
  });
  const disableMut = useMutation({
    mutationFn: (c: AccessCode) => disableAccessCode(c.id),
    onSuccess: invalidate,
    onError: (e: { message?: string }) => setError(e?.message ?? tc("serverError")),
  });

  const copy = async (c: AccessCode) => {
    try {
      await navigator.clipboard.writeText(c.code);
      setCopiedId(c.id);
      setTimeout(() => setCopiedId((v) => (v === c.id ? null : v)), 2000);
    } catch {
      setError(c.code);
    }
  };

  const columns: DataColumn<AccessCode>[] = [
    { key: "code", header: t("codes.colCode"), render: (c) => <span className="font-mono font-semibold" dir="ltr">{c.code}</span>, searchValue: (c) => `${c.code} ${c.batch ?? ""}` },
    { key: "uses", header: t("codes.colUses"), render: (c) => t("codes.usesValue", { used: c.used_count ?? 0, max: c.max_uses }) },
    { key: "expires", header: t("codes.colExpires"), render: (c) => (c.expires_at ? new Date(c.expires_at).toLocaleDateString("ar-EG") : t("codes.never")) },
    { key: "batch", header: t("codes.colBatch"), render: (c) => c.batch ?? "—" },
    {
      key: "status", header: t("codes.colStatus"),
      render: (c) => (c.status === "disabled"
        ? <Badge variant="outline">{t("codes.statusDisabled")}</Badge>
        : <Badge variant="teal">{t("codes.statusActive")}</Badge>),
    },
    {
      key: "actions", header: t("colActions"),
      render: (c) => (
        <span className="flex flex-wrap gap-1.5">
          <Button size="sm" variant="outline" onClick={() => copy(c)}>
            {copiedId === c.id ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
            {copiedId === c.id ? t("codes.copied") : t("codes.copy")}
          </Button>
          {c.status !== "disabled" && (
            <Button size="sm" variant="outline" className="text-accent-live"
              onClick={() => { if (window.confirm(t("codes.disableConfirm", { code: c.code }))) disableMut.mutate(c); }}>
              {t("codes.disable")}
            </Button>
          )}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-primary" aria-hidden /> {t("codes.title")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form className="grid gap-3 sm:grid-cols-4" onSubmit={(e) => { e.preventDefault(); genMut.mutate(); }}>
            <div>
              <label htmlFor="codes-count" className="mb-1.5 block text-sm font-semibold">{t("codes.count")}</label>
              <Input id="codes-count" type="number" min={1} max={500} value={count} onChange={(e) => setCount(e.target.value)} dir="ltr" />
            </div>
            <div>
              <label htmlFor="codes-max-uses" className="mb-1.5 block text-sm font-semibold">{t("codes.maxUses")}</label>
              <Input id="codes-max-uses" type="number" min={1} value={maxUses} onChange={(e) => setMaxUses(e.target.value)} dir="ltr" />
            </div>
            <div>
              <label htmlFor="codes-expires" className="mb-1.5 block text-sm font-semibold">{t("codes.expires")}</label>
              <Input id="codes-expires" type="datetime-local" value={expires} onChange={(e) => setExpires(e.target.value)} dir="ltr" />
            </div>
            <div className="flex items-end">
              <Button type="submit" disabled={genMut.isPending} className="w-full">
                {genMut.isPending ? tc("loading") : t("codes.generate")}
              </Button>
            </div>
          </form>
          {error && <p className="text-sm text-accent-live" role="alert">{error}</p>}
          {generated && (
            <div className="rounded-xl border border-border bg-background p-3">
              <p className="mb-2 text-sm font-semibold">{t("codes.generatedTitle", { batch: generated.batch })}</p>
              <ul className="flex flex-wrap gap-2">
                {generated.codes.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => copy(c)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1 font-mono text-sm font-semibold"
                      dir="ltr"
                      title={t("codes.copy")}
                    >
                      {c.code}
                      {copiedId === c.id ? <Check className="h-3.5 w-3.5 text-accent-teal" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      <DataTable columns={columns} rows={codes} loading={q.isLoading} error={q.isError} onRetry={() => q.refetch()} emptyText={t("codes.empty")} searchPlaceholder={t("search")} />
    </div>
  );
}
