import { describe, expect, it } from "vitest";
import { formatCents } from "@/src/entities/payment/api/billing-api";
import { formatDateTime, formatDuration } from "@/src/shared/lib/format";

describe("formatCents — money is always integer cents ÷ 100", () => {
  it("formats whole pounds without decimals", () => {
    expect(formatCents(15000)).toBe("150");
    expect(formatCents(100)).toBe("1");
    expect(formatCents(0)).toBe("0");
  });
  it("keeps piasters as decimals", () => {
    expect(formatCents(15050)).toBe("150.5");
    expect(formatCents(199)).toBe("1.99");
    expect(formatCents(5)).toBe("0.05");
  });
  it("groups thousands with a separator", () => {
    expect(formatCents(123456789)).toBe("1,234,567.89");
  });
});

describe("formatDuration", () => {
  it("renders m:ss under an hour and h:mm:ss above it", () => {
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(65)).toBe("1:05");
    expect(formatDuration(1800)).toBe("30:00");
    expect(formatDuration(3661)).toBe("1:01:01");
  });
  it("renders an em dash for missing values and clamps negatives", () => {
    expect(formatDuration(null)).toBe("—");
    expect(formatDuration(undefined)).toBe("—");
    expect(formatDuration(-30)).toBe("0:00");
  });
});

describe("formatDateTime", () => {
  it("renders an em dash for missing or invalid values", () => {
    expect(formatDateTime(null, "ar")).toBe("—");
    expect(formatDateTime("not-a-date", "en")).toBe("—");
  });
  it("formats a valid ISO instant in Cairo time without leaking the raw string", () => {
    const out = formatDateTime("2026-12-02T10:00:00.000Z", "en");
    expect(out).not.toContain("2026-12-02T");
    expect(out.length).toBeGreaterThan(0);
  });
});
