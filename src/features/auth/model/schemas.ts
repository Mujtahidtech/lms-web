import { z } from "zod";

type T = (key: string) => string;

/** Zod schemas with translated (next-intl) error messages — built per-locale in the forms. */
export function loginSchema(t: T) {
  return z.object({
    login: z.string().min(1, t("validation.required")),
    password: z.string().min(1, t("validation.required")),
    remember: z.boolean().optional(),
  });
}
export type LoginValues = z.infer<ReturnType<typeof loginSchema>>;

export function registerSchema(t: T) {
  return z.object({
    accountType: z.enum(["center", "solo"]),
    name: z.string().min(1, t("validation.required")),
    mobile: z.string().regex(/^[0-9+\s]{8,20}$/, t("validation.mobile")),
    email: z.string().email(t("validation.email")),
    password: z.string().min(8, t("validation.passwordMin")),
    governorate: z.string().min(1, t("validation.required")),
    centerName: z.string().optional(),
    centerAddress: z.string().optional(),
    teachersCount: z.string().optional(),
    subject: z.string().optional(),
    grade: z.string().optional(),
    studentsCount: z.string().optional(),
  }).superRefine((v, ctx) => {
    if (v.accountType === "center" && !v.centerName?.trim()) {
      ctx.addIssue({ code: "custom", path: ["centerName"], message: t("validation.required") });
    }
    if (v.accountType === "solo" && !v.subject?.trim()) {
      ctx.addIssue({ code: "custom", path: ["subject"], message: t("validation.required") });
    }
  });
}
export type RegisterValues = z.infer<ReturnType<typeof registerSchema>>;

export function otpSchema(t: T) {
  return z.object({ code: z.string().regex(/^\d{6}$/, t("validation.code")) });
}
export type OtpValues = z.infer<ReturnType<typeof otpSchema>>;
