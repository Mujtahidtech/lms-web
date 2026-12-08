"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { useShell } from "@/src/widgets/app-shell";
import { SubscriptionTab } from "./subscription-tab";
import { MyPaymentsTab } from "./my-payments-tab";
import { TenantMoneyTab } from "./tenant-money-tab";

type Tab = "subscription" | "mine" | "tenant";

/** /app/billing — managers get subscription + personal history + tenant money;
 *  everyone else (student / guardian / teacher) gets their personal history. */
export function BillingPage() {
  const t = useTranslations("billing");
  const { isManager } = useShell();
  const [tab, setTab] = useState<Tab>(isManager ? "subscription" : "mine");

  const tabs: { key: Tab; label: string; hidden?: boolean }[] = [
    { key: "subscription", label: t("tabs.subscription"), hidden: !isManager },
    { key: "mine", label: t("tabs.mine") },
    { key: "tenant", label: t("tabs.tenant"), hidden: !isManager },
  ];
  const active = tabs.some((x) => x.key === tab && !x.hidden) ? tab : "mine";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>

      {isManager && (
        <div role="tablist" aria-label={t("title")} className="flex flex-wrap gap-2">
          {tabs.filter((x) => !x.hidden).map((x) => (
            <button
              key={x.key}
              role="tab"
              aria-selected={active === x.key}
              onClick={() => setTab(x.key)}
              className={`min-h-10 rounded-full px-4 text-sm font-semibold ${
                active === x.key ? "bg-primary text-white" : "border border-border bg-surface text-muted-foreground"
              }`}
            >
              {x.label}
            </button>
          ))}
        </div>
      )}

      {active === "subscription" && <SubscriptionTab />}
      {active === "mine" && <MyPaymentsTab />}
      {active === "tenant" && <TenantMoneyTab />}
    </div>
  );
}
