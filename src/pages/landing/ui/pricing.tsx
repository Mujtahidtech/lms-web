"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Check } from "lucide-react";
import { Badge, Button, buttonVariants, Card, CardContent, CardHeader, CardTitle } from "@/src/shared/ui";
import { apiGet } from "@/src/shared/api";
import { cn } from "@/src/shared/lib/utils";

type Plan = { name: string; desc: string; monthly: number; yearly: number; features: string[] };
type ApiPlan = { name: string; description?: string | null; price_cents: number; yearly_price_cents: number; limits?: Record<string, number> | null };

/**
 * Pricing — tries the real Billing plans endpoint first; it currently
 * requires auth on the backend, so anonymous visitors get the documented
 * static fallback below (marked as display prices in the UI).
 */
export function Pricing() {
  const t = useTranslations("landing.pricing");
  const [yearlyBilling, setYearlyBilling] = useState(false);
  const fallback = t.raw("plans") as Plan[];
  const [plans, setPlans] = useState<Plan[]>(fallback);
  const [fromApi, setFromApi] = useState(false);

  useEffect(() => {
    let alive = true;
    apiGet<{ plans: ApiPlan[] }>("/billing/plans")
      .then((res) => {
        if (!alive || !res.plans?.length) return;
        setPlans(res.plans.map((p) => ({
          name: p.name,
          desc: p.description ?? "",
          monthly: Math.round(p.price_cents / 100),
          yearly: Math.round(p.yearly_price_cents / 100),
          features: fallback[1]?.features ?? [],
        })));
        setFromApi(true);
      })
      .catch(() => { /* documented static fallback stays */ });
    return () => { alive = false; };
  }, [fallback]);

  return (
    <div>
      <div className="mb-8 flex items-center justify-center gap-2" role="group" aria-label={t("monthly")}>
        <Button variant={yearlyBilling ? "outline" : "primary"} size="sm" onClick={() => setYearlyBilling(false)}>{t("monthly")}</Button>
        <Button variant={yearlyBilling ? "primary" : "outline"} size="sm" onClick={() => setYearlyBilling(true)}>{t("yearly")}</Button>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {plans.map((p, i) => (
          <Card key={p.name} className={cn(i === 1 && "border-primary shadow-lg shadow-primary/10 ring-1 ring-primary")}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>{p.name}</CardTitle>
                {i === 1 && <Badge variant="primary">{t("popular")}</Badge>}
              </div>
              <p className="text-sm text-muted-foreground">{p.desc}</p>
            </CardHeader>
            <CardContent>
              <p className="flex items-end gap-1">
                <span className="text-4xl font-bold" dir="ltr">{yearlyBilling ? p.yearly : p.monthly}</span>
                <span className="pb-1 text-sm text-muted-foreground">{t("perMonth")}</span>
              </p>
              <ul className="mt-4 space-y-2 text-sm">
                {(fromApi && p.features.length === 0 ? fallback[i]?.features ?? [] : p.features).map((f) => (
                  <li key={f} className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-accent-teal" aria-hidden />{f}</li>
                ))}
              </ul>
              <Link href="/register" className={cn(buttonVariants({ variant: i === 1 ? "primary" : "outline" }), "mt-6 w-full")}>{t("cta")}</Link>
            </CardContent>
          </Card>
        ))}
      </div>
      {!fromApi && <p className="mt-4 text-center text-xs text-muted-foreground">{t("fallbackNote")}</p>}
    </div>
  );
}
