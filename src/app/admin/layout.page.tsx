import { cookies } from "next/headers";
import { AdminShell } from "@/src/pages/admin";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const jar = await cookies();
  const locale = jar.get("sml-locale")?.value === "en" ? "en" : "ar";
  return <AdminShell locale={locale}>{children}</AdminShell>;
}
