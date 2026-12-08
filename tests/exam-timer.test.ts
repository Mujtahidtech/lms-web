import { describe, expect, it } from "vitest";
import {
  formatCountdown,
  isTimeDanger,
  remainingSeconds,
  remainingSecondsMs,
  serverClockOffsetMs,
} from "@/src/features/take-exam/model/timer";

describe("serverClockOffsetMs", () => {
  it("is positive when the client clock is behind the server", () => {
    const clientNow = Date.parse("2026-12-02T10:00:00.000Z");
    expect(serverClockOffsetMs("2026-12-02T10:00:30.000Z", clientNow)).toBe(30_000);
  });
  it("is negative when the client clock runs ahead of the server", () => {
    const clientNow = Date.parse("2026-12-02T10:05:00.000Z");
    expect(serverClockOffsetMs("2026-12-02T10:00:00.000Z", clientNow)).toBe(-300_000);
  });
  it("falls back to 0 for an unparseable server timestamp", () => {
    expect(serverClockOffsetMs("junk", 123)).toBe(0);
  });
});

describe("remainingSeconds — the deadline always comes from the server", () => {
  const deadline = "2026-12-02T11:00:00.000Z";

  it("counts down against the corrected (server) clock, not the raw client clock", () => {
    // Client clock is 5 minutes FAST: without the offset the student would
    // lose 5 minutes. server_now says the real time is 10:30.
    const clientNow = Date.parse("2026-12-02T10:35:00.000Z");
    const offset = serverClockOffsetMs("2026-12-02T10:30:00.000Z", clientNow);
    expect(remainingSeconds(deadline, offset, clientNow)).toBe(30 * 60);
  });
  it("clamps at zero after the deadline passes", () => {
    const after = Date.parse("2026-12-02T11:10:00.000Z");
    expect(remainingSeconds(deadline, 0, after)).toBe(0);
  });
  it("returns 0 for a missing or invalid deadline", () => {
    expect(remainingSeconds(null, 0, 0)).toBe(0);
    expect(remainingSeconds("junk", 0, 0)).toBe(0);
    expect(remainingSecondsMs(0, 0, 0)).toBe(0);
  });
  it("rounds to whole seconds", () => {
    const now = Date.parse("2026-12-02T10:59:00.400Z");
    expect(remainingSeconds(deadline, 0, now)).toBe(60);
  });
});

describe("formatCountdown / isTimeDanger", () => {
  it("formats MM:SS with zero padding, minutes may exceed 59", () => {
    expect(formatCountdown(0)).toEqual({ mm: "00", ss: "00" });
    expect(formatCountdown(65)).toEqual({ mm: "01", ss: "05" });
    expect(formatCountdown(3600)).toEqual({ mm: "60", ss: "00" });
    expect(formatCountdown(754)).toEqual({ mm: "12", ss: "34" });
  });
  it("clamps negative input", () => {
    expect(formatCountdown(-5)).toEqual({ mm: "00", ss: "00" });
  });
  it("danger starts at exactly 5 minutes remaining", () => {
    expect(isTimeDanger(300)).toBe(true);
    expect(isTimeDanger(301)).toBe(false);
    expect(isTimeDanger(0)).toBe(true);
  });
});
