import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Badge, Skeleton } from "@/src/shared/ui";
import { ThemeToggle, LocaleToggle } from "@/src/widgets/header";

const swatches = [
  { token: "--primary", hex: "#5145E3", name: "SML Indigo — الأساسي" },
  { token: "--primary-deep", hex: "#3B2FBF", name: "Indigo Deep — العمق" },
  { token: "--accent-live", hex: "#FF5C5C", name: "Live Coral — اللايف" },
  { token: "--accent-teal", hex: "#0FB5A6", name: "Teal — النجاح والتقدم" },
  { token: "--background", hex: "#F7F7FC / #12101F", name: "الخلفية" },
  { token: "--surface", hex: "#FFFFFF / #1C1930", name: "الأسطح والكروت" },
  { token: "--foreground", hex: "#1B1830 / #F2F1FA", name: "النص الأساسي" },
  { token: "--muted-foreground", hex: "#5E5A78 / #A7A3C4", name: "النص الثانوي" },
];

export async function BrandHomePage({ locale }: { locale: string }) {
  const t = await getTranslations();
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Image src="/brand/logo-mark.svg" alt="SML" width={52} height={52} priority />
          <div>
            <p className="text-xl font-bold leading-tight">{t("brand.name")} <span className="text-muted-foreground">· {t("brand.latin")}</span></p>
            <p className="text-sm text-muted-foreground">{t("brand.tagline")}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <LocaleToggle locale={locale} />
          <ThemeToggle />
        </div>
      </header>

      <section className="mt-10">
        <h1 className="text-3xl font-bold sm:text-4xl">{t("brandPage.title")}</h1>
        <p className="mt-2 text-muted-foreground">{t("brandPage.subtitle")}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Badge variant="live">● {t("common.liveNow")}</Badge>
          <Badge variant="teal">{t("brand.platform")}</Badge>
          <Badge variant="outline">Next.js · FSD · RTL</Badge>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="mb-4 text-xl font-bold">{t("brandPage.logoVersions")}</h2>
        <div className="grid gap-4 md:grid-cols-3">
          <Card><CardHeader><CardTitle>Mark</CardTitle></CardHeader><CardContent><Image src="/brand/logo-mark.svg" alt="SML mark" width={120} height={120} /></CardContent></Card>
          <Card><CardHeader><CardTitle>Horizontal</CardTitle></CardHeader><CardContent><Image src="/brand/logo-horizontal.svg" alt="SML horizontal" width={280} height={67} /></CardContent></Card>
          <Card><CardHeader><CardTitle>App icon</CardTitle></CardHeader><CardContent><Image src="/brand/logo-icon.svg" alt="SML icon" width={96} height={96} className="rounded-2xl" /></CardContent></Card>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="mb-4 text-xl font-bold">{t("brandPage.colors")}</h2>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {swatches.map((s) => (
            <Card key={s.token}>
              <div className="h-16 rounded-t-xl border-b border-border" style={{ background: `var(${s.token})` }} />
              <CardContent>
                <p className="font-semibold">{s.name}</p>
                <p className="text-sm text-muted-foreground" dir="ltr">{s.token}</p>
                <p className="text-sm text-muted-foreground" dir="ltr">{s.hex}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="mt-10 grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>{t("brandPage.typography")}</CardTitle></CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">IBM Plex Sans Arabic — أبجد هوز ١٢٣</p>
            <p className="mt-2">نص أساسي بحجم 16px: الطالب يتابع دروسه واختباراته، وولي الأمر يتابع التقدم والدرجات من مكان واحد.</p>
            <p className="mt-2 text-sm text-muted-foreground">نص ثانوي أصغر بلون هادئ للملاحظات والوصف.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{t("brandPage.components")}</CardTitle></CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              <Button>{t("common.start")}</Button>
              <Button variant="live">● {t("common.liveNow")}</Button>
              <Button variant="outline">{t("common.demo")}</Button>
              <Button variant="ghost">{t("common.login")}</Button>
            </div>
            <div className="mt-4 grid gap-2">
              <Label htmlFor="demo-mobile">رقم الموبايل</Label>
              <Input id="demo-mobile" inputMode="tel" placeholder="01xxxxxxxxx" />
            </div>
            <div className="mt-4 grid gap-2" aria-hidden>
              <Skeleton className="h-4 w-2/3" /><Skeleton className="h-4 w-1/2" /><Skeleton className="h-24 w-full" />
            </div>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
