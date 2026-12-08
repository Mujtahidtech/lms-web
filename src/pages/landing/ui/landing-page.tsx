import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@/src/shared/ui";
import { MarketingHeader } from "@/src/widgets/marketing-header/ui/marketing-header";
import { MarketingFooter } from "@/src/widgets/marketing-footer/ui/marketing-footer";
import { HeroMock } from "./hero-mock";
import { JokerMock } from "./joker-mock";
import { Pricing } from "./pricing";
import { Faq } from "./faq";
import { DemoForm } from "./demo-form";
import { BookOpenCheck, ChartColumn, MessagesSquare, ShieldCheck, Timer, Wallet } from "lucide-react";

const FEATURE_ICONS = [BookOpenCheck, Timer, Wallet, MessagesSquare, ChartColumn, ShieldCheck];

function SectionTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mx-auto mb-10 max-w-2xl text-center">
      <h2 className="text-3xl font-bold sm:text-4xl">{title}</h2>
      {subtitle && <p className="mt-3 text-muted-foreground">{subtitle}</p>}
    </div>
  );
}

export async function LandingPage({ locale }: { locale: string }) {
  const t = await getTranslations("landing");
  const tc = await getTranslations("common");

  return (
    <div className="min-h-screen">
      <MarketingHeader locale={locale} />
      <main>
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-primary/10 via-transparent to-transparent" aria-hidden />
          <div className="relative mx-auto grid w-full max-w-6xl items-center gap-10 px-4 pb-16 pt-12 sm:px-6 lg:grid-cols-2 lg:pt-20">
            <div>
              <Badge variant="teal">{t("hero.badge")}</Badge>
              <h1 className="mt-4 text-4xl font-bold leading-[1.2] sm:text-5xl">{t("hero.title")}</h1>
              <p className="mt-4 text-lg text-muted-foreground">{t("hero.subtitle")}</p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link href="/register"><Button size="lg">{t("hero.primaryCta")}</Button></Link>
                <Link href="/login"><Button size="lg" variant="outline">{t("hero.secondaryCta")}</Button></Link>
              </div>
              <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
                {(t.raw("hero.trust") as string[]).map((x) => <li key={x}>✓ {x}</li>)}
              </ul>
            </div>
            <HeroMock />
          </div>
        </section>

        {/* Audience — FR-LND-02 */}
        <section id="audience" className="mx-auto w-full max-w-6xl scroll-mt-24 px-4 py-16 sm:px-6">
          <SectionTitle title={t("audience.title")} subtitle={t("audience.subtitle")} />
          <div className="grid gap-5 md:grid-cols-2">
            {(["center", "teacher"] as const).map((kind) => (
              <Card key={kind} className="flex flex-col">
                <CardHeader>
                  <CardTitle className="text-2xl">{t(`audience.${kind}.title`)}</CardTitle>
                  <p className="text-muted-foreground">{t(`audience.${kind}.desc`)}</p>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col">
                  <ul className="flex-1 space-y-2.5">
                    {(t.raw(`audience.${kind}.points`) as string[]).map((p) => (
                      <li key={p} className="flex items-start gap-2"><span className="mt-0.5 text-accent-teal">✓</span>{p}</li>
                    ))}
                  </ul>
                  <Link href="/register" className="mt-6"><Button className="w-full" variant={kind === "center" ? "primary" : "outline"}>{t(`audience.${kind}.cta`)}</Button></Link>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Joker — FR-LND-03 */}
        <section id="joker" className="scroll-mt-24 bg-surface py-16">
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
            <SectionTitle title={t("joker.title")} subtitle={t("joker.subtitle")} />
            <JokerMock />
            <ul className="mx-auto mt-8 grid max-w-4xl gap-3 sm:grid-cols-2">
              {(t.raw("joker.points") as string[]).map((p) => (
                <li key={p} className="flex items-start gap-2 rounded-xl border border-border bg-background px-4 py-3">
                  <span className="mt-0.5 text-accent-live">●</span>{p}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="mx-auto w-full max-w-6xl scroll-mt-24 px-4 py-16 sm:px-6">
          <SectionTitle title={t("features.title")} />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(t.raw("features.items") as Array<{ title: string; desc: string }>).map((f, i) => {
              const Icon = FEATURE_ICONS[i % FEATURE_ICONS.length];
              return (
                <Card key={f.title}>
                  <CardContent className="pt-5">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="h-6 w-6" aria-hidden /></span>
                    <h3 className="mt-3 text-lg font-bold">{f.title}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{f.desc}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Guardian journey */}
        <section id="guardian" className="scroll-mt-24 bg-surface py-16">
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
            <SectionTitle title={t("guardian.title")} subtitle={t("guardian.subtitle")} />
            <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {(t.raw("guardian.steps") as Array<{ title: string; desc: string }>).map((s, i) => (
                <li key={s.title} className="rounded-2xl border border-border bg-background p-5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground">{i + 1}</span>
                  <h3 className="mt-3 font-bold">{s.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{s.desc}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="mx-auto w-full max-w-6xl scroll-mt-24 px-4 py-16 sm:px-6">
          <SectionTitle title={t("pricing.title")} subtitle={t("pricing.subtitle")} />
          <Pricing />
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-24 bg-surface py-16">
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
            <SectionTitle title={t("faq.title")} />
            <Faq />
          </div>
        </section>

        {/* Demo form — FR-LND-06 */}
        <section id="demo" className="mx-auto w-full max-w-3xl scroll-mt-24 px-4 py-16 sm:px-6">
          <SectionTitle title={t("demo.title")} subtitle={t("demo.subtitle")} />
          <DemoForm />
          <p className="mt-6 text-center text-sm text-muted-foreground">
            {tc("start")} — <Link href="/register" className="font-semibold text-primary hover:underline">{t("hero.primaryCta")}</Link>
          </p>
        </section>
      </main>
      <MarketingFooter />
    </div>
  );
}
