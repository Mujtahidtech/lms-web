import { cookies } from "next/headers";
import { AppShell } from "@/src/widgets/app-shell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const jar = await cookies();
  const locale = jar.get("sml-locale")?.value === "en" ? "en" : "ar";
  return <AppShell locale={locale}>{children}</AppShell>;
}
