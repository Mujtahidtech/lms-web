import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

export async function MarketingFooter() {
  const t = await getTranslations("landing");
  const tb = await getTranslations("brand");
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <Image src="/brand/logo-mark.svg" alt="SML" width={40} height={40} />
            <p className="text-lg font-bold">{tb("name")} · {tb("latin")}</p>
          </div>
          <p className="mt-3 max-w-md text-sm text-muted-foreground">{t("footer.desc")}</p>
        </div>
        <nav aria-label={t("footer.product")}>
          <p className="font-bold">{t("footer.product")}</p>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li><a href="#audience" className="hover:text-foreground">{t("nav.audience")}</a></li>
            <li><a href="#joker" className="hover:text-foreground">{t("nav.joker")}</a></li>
            <li><a href="#pricing" className="hover:text-foreground">{t("nav.pricing")}</a></li>
            <li><a href="#faq" className="hover:text-foreground">{t("nav.faq")}</a></li>
          </ul>
        </nav>
        <nav aria-label={t("footer.company")}>
          <p className="font-bold">{t("footer.company")}</p>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li><Link href="/register" className="hover:text-foreground">{t("hero.primaryCta")}</Link></li>
            <li><Link href="/login" className="hover:text-foreground">{t("demo.title")}</Link></li>
            <li><Link href="/brand" className="hover:text-foreground">{t("footer.brandPage")}</Link></li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-border py-4 text-center text-xs text-muted-foreground">{t("footer.rights")}</div>
    </footer>
  );
}
