"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button, Card, CardContent, Input, Label } from "@/src/shared/ui";
import { apiPost, type ApiError } from "@/src/shared/api";

/** "Request a demo" form — posts to the real POST /platform/leads endpoint. */
export function DemoForm() {
  const t = useTranslations("landing.demo");
  const tc = useTranslations("common");
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [type, setType] = useState("center");
  const [message, setMessage] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "success" | "error" | "conn">("idle");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("sending");
    try {
      await apiPost("/platform/leads", {
        name, mobile,
        email: email || undefined,
        type,
        message: message || undefined,
      });
      setState("success");
    } catch (err) {
      // ApiError = the server answered (validation etc.); anything else = unreachable.
      setState((err as ApiError)?.status ? "error" : "conn");
    }
  };

  if (state === "success") {
    return (
      <Card><CardContent className="py-10 text-center">
        <p className="text-lg font-bold text-accent-teal">{t("success")}</p>
      </CardContent></Card>
    );
  }

  return (
    <Card>
      <CardContent className="pt-5">
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="demo-name">{t("name")}</Label>
            <Input id="demo-name" required value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          </div>
          <div>
            <Label htmlFor="demo-mobile">{t("mobile")}</Label>
            <Input id="demo-mobile" required inputMode="tel" dir="ltr" className="text-start" value={mobile} onChange={(e) => setMobile(e.target.value)} autoComplete="tel" />
          </div>
          <div>
            <Label htmlFor="demo-email">{t("email")}</Label>
            <Input id="demo-email" type="email" dir="ltr" className="text-start" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          </div>
          <div>
            <Label htmlFor="demo-type">{t("type")}</Label>
            <select id="demo-type" value={type} onChange={(e) => setType(e.target.value)}
              className="min-h-10 w-full rounded-lg border border-border bg-surface px-3 text-base text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <option value="center">{t("center")}</option>
              <option value="solo">{t("teacher")}</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="demo-message">{t("message")}</Label>
            <textarea id="demo-message" rows={3} value={message} onChange={(e) => setMessage(e.target.value)}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
          </div>
          {state === "error" && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300 sm:col-span-2">{t("error")}</p>}
          {state === "conn" && <p role="alert" className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-200 sm:col-span-2">{tc("connectionError")}</p>}
          <Button type="submit" size="lg" className="sm:col-span-2" disabled={state === "sending"}>
            {state === "sending" ? t("sending") : t("submit")}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
