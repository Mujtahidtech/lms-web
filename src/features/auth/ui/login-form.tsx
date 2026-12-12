"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label } from "@/src/shared/ui";
import { useSessionStore } from "@/src/shared/lib/store";
import { useSessionHydrated } from "@/src/shared/lib/use-session-hydrated";
import { homePathFor } from "@/src/shared/lib/home-path";
import { loginUser, toSessionUser } from "../api/auth-api";
import { loginSchema, type LoginValues } from "../model/schemas";
import { applyServerErrors, debugOtpOf, FieldError, isApiError } from "./form-utils";

export function LoginForm() {
  const t = useTranslations("auth");
  const tc = useTranslations("common");
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = useSessionStore((s) => s.token);
  const sessionUser = useSessionStore((s) => s.user);
  const setToken = useSessionStore((s) => s.setToken);
  const setUser = useSessionStore((s) => s.setUser);
  const hydrated = useSessionHydrated();
  const [formError, setFormError] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema((k) => t(k))),
    // `/login?login=010…` comes from the welcome message a center sends to a
    // new student, so the student only has to type the password.
    defaultValues: { remember: true, login: searchParams?.get("login") ?? "" },
  });

  // Already signed in (e.g. opened /login from a bookmark): go home.
  useEffect(() => {
    if (hydrated && token) router.replace(homePathFor(sessionUser));
  }, [hydrated, token, sessionUser, router]);

  const onSubmit = async (values: LoginValues) => {
    setFormError(null);
    try {
      const res = await loginUser({ login: values.login, password: values.password });
      setUser(toSessionUser(res.user));
      if (res.token) setToken(res.token);
      router.push(homePathFor(toSessionUser(res.user)));
    } catch (e) {
      if (isApiError(e)) {
        if (e.code === "MOBILE_NOT_VERIFIED") {
          // Backend re-issued an OTP — send the user to the verification screen.
          try {
            sessionStorage.setItem("sml-pending-mobile", values.login);
            const otp = debugOtpOf(e);
            if (otp) sessionStorage.setItem("sml-debug-otp", otp);
          } catch {}
          router.push("/verify-otp");
          return;
        }
        if (e.code === "INVALID_CREDENTIALS") { setFormError(t("login.invalid")); return; }
        applyServerErrors(e, setError);
        setFormError(e.status >= 500 ? tc("serverError") : e.message);
      } else {
        setFormError(tc("connectionError"));
      }
    }
  };

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle className="text-2xl">{t("login.title")}</CardTitle>
        <p className="text-sm text-muted-foreground">{t("login.subtitle")}</p>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div>
            <Label htmlFor="login">{t("fields.login")}</Label>
            <Input id="login" autoComplete="username" {...register("login")} />
            <FieldError message={errors.login?.message} />
          </div>
          <div>
            <Label htmlFor="password">{t("fields.password")}</Label>
            <Input id="password" type="password" autoComplete="current-password" {...register("password")} />
            <FieldError message={errors.password?.message} />
          </div>
          <div className="flex items-center justify-between text-sm">
            <label className="flex cursor-pointer items-center gap-2">
              <input type="checkbox" className="h-4 w-4 accent-primary" {...register("remember")} />
              {t("login.remember")}
            </label>
            <Link href="/forgot-password" className="font-medium text-primary hover:underline">{t("login.forgot")}</Link>
          </div>
          {formError && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{formError}</p>}
          <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
            {isSubmitting ? tc("loading") : t("login.submit")}
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            {t("login.noAccount")} <Link href="/register" className="font-semibold text-primary hover:underline">{t("login.createOne")}</Link>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
