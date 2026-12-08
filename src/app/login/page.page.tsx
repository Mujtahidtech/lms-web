import { cookies } from "next/headers";
import { LoginPage } from "@/src/pages/login";

export default async function LoginRoute() {
  const jar = await cookies();
  const locale = jar.get("sml-locale")?.value === "en" ? "en" : "ar";
  return <LoginPage locale={locale} />;
}
