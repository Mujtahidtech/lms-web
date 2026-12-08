import { cookies } from "next/headers";
import { BrandHomePage } from "@/src/pages/brand-home";

export default async function BrandPage() {
  const jar = await cookies();
  const locale = jar.get("sml-locale")?.value === "en" ? "en" : "ar";
  return <BrandHomePage locale={locale} />;
}
