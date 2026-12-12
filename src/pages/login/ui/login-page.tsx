import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LoginForm } from "@/src/features/auth";
import { LocaleToggle, ThemeToggle } from "@/src/widgets/header";

export async function LoginPage({ locale }: { locale: string }) {
  const tc = await getTranslations("common");
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col items-center justify-center px-4 py-10">
      <div className="mb-6 flex w-full items-center justify-between">
        <Link href="/" className="flex items-center gap-2" aria-label="SML">
          <Image src="/brand/logo-mark.svg" alt="SML" width={40} height={40} />
          <span className="font-bold">SML · سمل</span>
        </Link>
        <span className="flex gap-2"><LocaleToggle locale={locale} /><ThemeToggle /></span>
      </div>
      {/* LoginForm reads ?login= (useSearchParams), which needs a Suspense boundary. */}
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
      <Link href="/" className="mt-6 text-sm text-muted-foreground hover:text-foreground">{tc("backHome")}</Link>
    </main>
  );
}
