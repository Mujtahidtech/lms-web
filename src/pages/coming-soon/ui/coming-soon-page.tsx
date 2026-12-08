"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Hammer } from "lucide-react";
import { Button, Card, CardContent } from "@/src/shared/ui";

export function ComingSoonPage({ titleKey, phase }: { titleKey: string; phase: number }) {
  const t = useTranslations("comingSoon");
  const tn = useTranslations("shell.nav");
  return (
    <Card className="mx-auto max-w-xl">
      <CardContent className="space-y-4 py-10 text-center">
        <Hammer className="mx-auto h-10 w-10 text-primary" aria-hidden />
        <h1 className="text-2xl font-bold">{tn(titleKey)}</h1>
        <p className="text-muted-foreground">{t("desc", { phase })}</p>
        <Link href="/app"><Button variant="outline">{t("back")}</Button></Link>
      </CardContent>
    </Card>
  );
}
