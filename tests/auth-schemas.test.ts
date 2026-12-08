import { describe, expect, it } from "vitest";
import { loginSchema, otpSchema, registerSchema } from "@/src/features/auth/model/schemas";

// Translator stub: returns the message key so assertions stay locale-free.
const t = (key: string) => key;

describe("loginSchema", () => {
  it("accepts a login identifier and password", () => {
    const res = loginSchema(t).safeParse({ login: "01001234567", password: "secret" });
    expect(res.success).toBe(true);
  });
  it("rejects empty fields with the required message", () => {
    const res = loginSchema(t).safeParse({ login: "", password: "" });
    expect(res.success).toBe(false);
    if (!res.success) {
      const paths = res.error.issues.map((i) => i.path.join("."));
      expect(paths).toContain("login");
      expect(paths).toContain("password");
      expect(res.error.issues.every((i) => i.message === "validation.required")).toBe(true);
    }
  });
});

describe("registerSchema", () => {
  const base = {
    name: "أحمد",
    mobile: "0100 123 4567",
    email: "a@example.com",
    password: "password123",
    governorate: "الشرقية",
  };

  it("accepts a complete center registration", () => {
    const res = registerSchema(t).safeParse({ ...base, accountType: "center", centerName: "سنتر النور" });
    expect(res.success).toBe(true);
  });
  it("requires centerName for center accounts", () => {
    const res = registerSchema(t).safeParse({ ...base, accountType: "center" });
    expect(res.success).toBe(false);
    if (!res.success) expect(res.error.issues.some((i) => i.path.join(".") === "centerName")).toBe(true);
  });
  it("requires subject for solo-teacher accounts (and not centerName)", () => {
    const bad = registerSchema(t).safeParse({ ...base, accountType: "solo" });
    expect(bad.success).toBe(false);
    if (!bad.success) expect(bad.error.issues.some((i) => i.path.join(".") === "subject")).toBe(true);
    const good = registerSchema(t).safeParse({ ...base, accountType: "solo", subject: "رياضيات" });
    expect(good.success).toBe(true);
  });
  it("rejects an invalid mobile, email, and short password", () => {
    const res = registerSchema(t).safeParse({
      ...base, accountType: "solo", subject: "فيزياء",
      mobile: "abc", email: "nope", password: "short",
    });
    expect(res.success).toBe(false);
    if (!res.success) {
      const byPath = new Map(res.error.issues.map((i) => [i.path.join("."), i.message]));
      expect(byPath.get("mobile")).toBe("validation.mobile");
      expect(byPath.get("email")).toBe("validation.email");
      expect(byPath.get("password")).toBe("validation.passwordMin");
    }
  });
});

describe("otpSchema", () => {
  it("accepts exactly 6 digits", () => {
    expect(otpSchema(t).safeParse({ code: "123456" }).success).toBe(true);
  });
  it("rejects shorter, longer, or non-numeric codes", () => {
    for (const code of ["12345", "1234567", "12a456", ""]) {
      const res = otpSchema(t).safeParse({ code });
      expect(res.success).toBe(false);
      if (!res.success) expect(res.error.issues[0].message).toBe("validation.code");
    }
  });
});
