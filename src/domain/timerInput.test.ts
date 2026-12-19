import { describe, expect, it } from "vite-plus/test";
import { formatTimerFields, parseTimerFields } from "./timerInput";

describe("timer input conversion", () => {
  it("converts between 25 minutes 00 seconds and 1500 seconds", () => {
    expect(formatTimerFields(1500)).toEqual({ minutes: "25", seconds: "00" });
    expect(parseTimerFields("25", "00")).toEqual({ ok: true, seconds: 1500 });
  });

  it("preserves untimed steps and round-trips existing timer data", () => {
    expect(formatTimerFields(null)).toEqual({ minutes: "", seconds: "" });
    expect(parseTimerFields("", "")).toEqual({ ok: true, seconds: null });

    for (const seconds of [1, 30, 59, 60, 90, 150, 300, 1500, 86400]) {
      const fields = formatTimerFields(seconds);
      expect(parseTimerFields(fields.minutes, fields.seconds)).toEqual({ ok: true, seconds });
    }
  });

  it("treats a blank component as zero and accepts full-width digits", () => {
    expect(parseTimerFields("25", "")).toEqual({ ok: true, seconds: 1500 });
    expect(parseTimerFields("", "30")).toEqual({ ok: true, seconds: 30 });
    expect(parseTimerFields("０２", "０５")).toEqual({ ok: true, seconds: 125 });
  });

  it("reports specific errors for out-of-range seconds, zero, and the upper limit", () => {
    for (const seconds of ["60", "-1", "1.5", "abc"]) {
      expect(parseTimerFields("1", seconds)).toEqual({ ok: false, error: "secondsRange" });
    }
    expect(parseTimerFields("0", "0")).toEqual({ ok: false, error: "zero" });
    expect(parseTimerFields("", "0")).toEqual({ ok: false, error: "zero" });
    expect(parseTimerFields("0", "")).toEqual({ ok: false, error: "zero" });
    expect(parseTimerFields("1440", "01")).toEqual({ ok: false, error: "tooLong" });
    expect(parseTimerFields("1441", "00")).toEqual({ ok: false, error: "tooLong" });
    expect(parseTimerFields("999999999999999999999999", "00")).toEqual({
      ok: false,
      error: "tooLong",
    });
    expect(parseTimerFields("abc", "30")).toEqual({ ok: false, error: "minutesRange" });
  });

  it("allows the 24-hour maximum", () => {
    expect(parseTimerFields("1440", "00")).toEqual({ ok: true, seconds: 86400 });
    expect(formatTimerFields(86400)).toEqual({ minutes: "1440", seconds: "00" });
  });
});
