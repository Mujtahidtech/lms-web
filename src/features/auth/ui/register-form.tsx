"use client";
import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { Building2, UserRound } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label } from "@/src/shared/ui";
import { cn } from "@/src/shared/lib/utils";
import { registerUser } from "../api/auth-api";
import { registerSchema, type RegisterValues } from "../model/schemas";
import { applyServerErrors, FieldError, isApiError } from "./form-utils";
import { VerifyOtpForm } from "./verify-otp-form";

const GOVERNORATES = ["القاهرة", "الجيزة", "الإسكندرية", "الشرقية", "الدقهلية", "الغربية", "المنوفية", "القليوبية", "البحيرة", "كفر الشيخ", "الفيوم", "بني سويف", "المنيا", "أسيوط", "سوهاج", "قنا", "الأقصر", "أسوان", "البحر الأحمر", "الإسماعيلية", "السويس", "بورسعيد", "دمياط", "شمال سيناء", "جنوب سيناء", "مطروح", "الوادي الجديد"];

export function RegisterForm() {
  const t = useTranslations("auth");
  const tc = useTranslations("common");
  const [formError, setFormError] = useState<string | null>(null);
  const [otpStep, setOtpStep] = useState<{ mobile: string; debugOtp: string | null } | null>(null);
  const { register, handleSubmit, setError, watch, setValue, formState: { errors, isSubmitting } } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema((k) => t(k))),
    defaultValues: { accountType: "center" },
  });
  const accountType = watch("accountType");

  if (otpStep) return <VerifyOtpForm mobile={otpStep.mobile} debugOtp={otpStep.debugOtp} />;

  const onSubmit = async (v: RegisterValues) => {
    setFormError(null);
    try {
      const res = await registerUser({
        name: v.name, mobile: v.mobile, email: v.email, password: v.password,
        governorate: v.governorate, device_name: "web",
      });
      // The tenant itself is created right after OTP verification (needs the
      // token). Extra SRS fields (subject/grade/counts) have no backend column
      // yet — kept in the form per SRS and documented in the phase report.
      try {
        sessionStorage.setItem("sml-pending-tenant", JSON.stringify({
          type: v.accountType,
          name: v.accountType === "center" ? v.centerName : v.name,
          address: v.accountType === "center" ? v.centerAddress : undefined,
        }));
        if (res.debug_otp) sessionStorage.setItem("sml-debug-otp", res.debug_otp);
      } catch {}
      setOtpStep({ mobile: v.mobile, debugOtp: res.debug_otp ?? null });
    } catch (e) {
      if (isApiError(e)) {
        applyServerErrors(e, setError);
        setFormError(e.status >= 500 ? tc("serverError") : e.message);
      } else setFormError(tc("connectionError"));
    }
  };

  const typeCard = (type: "center" | "solo", Icon: typeof Building2, title: string, desc: string) => (
    <button
      type="button"
      onClick={() => setValue("accountType", type, { shouldValidate: true })}
      aria-pressed={accountType === type}
      className={cn(
        "flex flex-1 flex-col items-start gap-1 rounded-xl border p-4 text-start transition-colors",
        accountType === type ? "border-primary bg-primary/5 ring-2 ring-ring" : "border-border bg-surface hover:border-primary/50"
      )}
    >
      <Icon className="h-6 w-6 text-primary" aria-hidden />
      <span className="font-bold">{title}</span>
      <span className="text-sm text-muted-foreground">{desc}</span>
    </button>
  );

  return (
    <Card className="w-full max-w-xl">
      <CardHeader>
        <CardTitle className="text-2xl">{t("register.title")}</CardTitle>
        <p className="text-sm text-muted-foreground">{t("register.subtitle")}</p>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div>
            <Label>{t("register.whoTitle")}</Label>
            <div className="mt-2 flex flex-col gap-3 sm:flex-row">
              {typeCard("center", Building2, t("register.center"), t("register.centerDesc"))}
              {typeCard("solo", UserRound, t("register.teacher"), t("register.teacherDesc"))}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {t("register.studentNote")} <span className="font-semibold">{t("register.studentLink")}</span>
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="name">{t("fields.name")}</Label>
              <Input id="name" autoComplete="name" {...register("name")} />
              <FieldError message={errors.name?.message} />
            </div>
            <div>
              <Label htmlFor="mobile">{t("fields.mobile")}</Label>
              <Input id="mobile" inputMode="tel" autoComplete="tel" dir="ltr" className="text-start" {...register("mobile")} />
              <FieldError message={errors.mobile?.message} />
            </div>
            <div>
              <Label htmlFor="email">{t("fields.email")}</Label>
              <Input id="email" type="email" autoComplete="email" dir="ltr" className="text-start" {...register("email")} />
              <FieldError message={errors.email?.message} />
            </div>
            <div>
              <Label htmlFor="password">{t("fields.password")}</Label>
              <Input id="password" type="password" autoComplete="new-password" {...register("password")} />
              <FieldError message={errors.password?.message} />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="governorate">{t("fields.governorate")}</Label>
              <Input id="governorate" list="sml-governorates" {...register("governorate")} />
              <datalist id="sml-governorates">{GOVERNORATES.map((g) => <option key={g} value={g} />)}</datalist>
              <FieldError message={errors.governorate?.message} />
            </div>
          </div>

          {accountType === "center" ? (
            <div className="grid gap-4 rounded-xl border border-border p-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="centerName">{t("register.centerName")}</Label>
                <Input id="centerName" {...register("centerName")} />
                <FieldError message={errors.centerName?.message} />
              </div>
              <div>
                <Label htmlFor="teachersCount">{t("register.teachersCount")}</Label>
                <Input id="teachersCount" inputMode="numeric" {...register("teachersCount")} />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="centerAddress">{t("register.centerAddress")}</Label>
                <Input id="centerAddress" {...register("centerAddress")} />
              </div>
            </div>
          ) : (
            <div className="grid gap-4 rounded-xl border border-border p-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="subject">{t("register.subject")}</Label>
                <Input id="subject" {...register("subject")} />
                <FieldError message={errors.subject?.message} />
              </div>
              <div>
                <Label htmlFor="grade">{t("register.grade")}</Label>
                <Input id="grade" {...register("grade")} />
              </div>
              <div>
                <Label htmlFor="studentsCount">{t("register.studentsCount")}</Label>
                <Input id="studentsCount" inputMode="numeric" {...register("studentsCount")} />
              </div>
            </div>
          )}

          {formError && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{formError}</p>}
          <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
            {isSubmitting ? t("register.sending") : t("register.submit")}
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            {t("register.haveAccount")} <Link href="/login" className="font-semibold text-primary hover:underline">{tc("login")}</Link>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
