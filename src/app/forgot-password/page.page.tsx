import { cookies } from "next/headers";
import { ForgotPasswordPage } from "@/src/pages/forgot-password";

export default async function ForgotPasswordRoute() {
  const jar = await cookies();
  const locale = jar.get("sml-locale")?.value === "en" ? "en" : "ar";
  return <ForgotPasswordPage locale={locale} />;
}
