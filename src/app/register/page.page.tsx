import { cookies } from "next/headers";
import { RegisterPage } from "@/src/pages/register";

export default async function RegisterRoute() {
  const jar = await cookies();
  const locale = jar.get("sml-locale")?.value === "en" ? "en" : "ar";
  return <RegisterPage locale={locale} />;
}
