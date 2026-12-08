import { cookies } from "next/headers";
import { LandingPage } from "@/src/pages/landing";

export default async function Page() {
  const jar = await cookies();
  const locale = jar.get("sml-locale")?.value === "en" ? "en" : "ar";
  return <LandingPage locale={locale} />;
}
