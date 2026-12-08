"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/src/shared/lib/utils";
import { useShell } from "@/src/widgets/app-shell";
import { ExamsListTab } from "./exams-list-tab";
import { BanksTab } from "./banks-tab";
import { GradingTab } from "./grading-tab";
import { StudentExams } from "./student-exams";

type Tab = "exams" | "banks" | "grading";

export function ExamsPage() {
  const { isStaff, isStudent } = useShell();
  if (!isStaff) return <StudentExams />;
  return <StaffExams showGrading={!isStudent} />;
}

function StaffExams({ showGrading }: { showGrading: boolean }) {
  const t = useTranslations("exams");
  const [tab, setTab] = useState<Tab>("exams");
  const tabs: { key: Tab; label: string; hidden?: boolean }[] = [
    { key: "exams", label: t("tabs.exams") },
    { key: "banks", label: t("tabs.banks") },
    { key: "grading", label: t("tabs.grading"), hidden: !showGrading },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>

      <div role="tablist" aria-label={t("title")} className="flex flex-wrap gap-2">
        {tabs.filter((x) => !x.hidden).map((x) => (
          <button
            key={x.key}
            role="tab"
            aria-selected={tab === x.key}
            onClick={() => setTab(x.key)}
            className={cn(
              "min-h-10 rounded-full border px-4 text-sm font-semibold transition-colors",
              tab === x.key
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-surface text-foreground hover:bg-background"
            )}
          >
            {x.label}
          </button>
        ))}
      </div>

      {tab === "exams" && <ExamsListTab />}
      {tab === "banks" && <BanksTab />}
      {tab === "grading" && <GradingTab />}
    </div>
  );
}
