import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import ar from "../shared/i18n/messages/ar.json";
import en from "../shared/i18n/messages/en.json";

export default getRequestConfig(async () => {
  const jar = await cookies();
  const locale = jar.get("sml-locale")?.value === "en" ? "en" : "ar";
  return { locale, messages: locale === "en" ? en : ar, timeZone: "Africa/Cairo" };
});
