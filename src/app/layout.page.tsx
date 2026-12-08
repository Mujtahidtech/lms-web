import type { Metadata } from "next";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import { cookies } from "next/headers";
import "./globals.css";
import { Providers } from "./providers";
import ar from "@/src/shared/i18n/messages/ar.json";
import en from "@/src/shared/i18n/messages/en.json";

const plexArabic = IBM_Plex_Sans_Arabic({
  variable: "--font-plex-arabic",
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: { default: "SML | سمل — منصة السناتر والمدرسين", template: "%s | SML" },
  description: "منصة SML للسناتر والمدرسين المستقلين: دروس لايف، شات مباشر، اختبارات، ومتابعة أولياء الأمور.",
  openGraph: { title: "SML — سمل", description: "علّم، تواصل، مباشرةً", images: [{ url: "/og.svg", width: 1200, height: 630, alt: "SML — علّم، تواصل، مباشرةً" }], type: "website", siteName: "SML" },
  twitter: { card: "summary_large_image", title: "SML — سمل", description: "علّم، تواصل، مباشرةً", images: ["/og.svg"] },
  icons: { icon: "/brand/logo-icon.svg" },
};

const themeScript = `try{var t=localStorage.getItem('sml-theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const jar = await cookies();
  const locale = jar.get("sml-locale")?.value === "en" ? "en" : "ar";
  const messages = locale === "en" ? en : ar;
  return (
    <html lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} className={`${plexArabic.variable} h-full antialiased`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body className="min-h-full">
        <Providers locale={locale} messages={messages}>{children}</Providers>
      </body>
    </html>
  );
}
