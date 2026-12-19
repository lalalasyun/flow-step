export const MAX_TIMER_SECONDS = 86400;

export type TimerInputFields = {
  minutes: string;
  seconds: string;
};

export type TimerInputError = "minutesRange" | "secondsRange" | "zero" | "tooLong";

export type TimerInputResult =
  | { ok: true; seconds: number | null }
  | { ok: false; error: TimerInputError };

const normalizeDigits = (value: string) =>
  value.trim().replace(/[０-９]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0xfee0));

export function formatTimerFields(seconds: number | null): TimerInputFields {
  if (seconds === null) return { minutes: "", seconds: "" };
  return {
    minutes: String(Math.floor(seconds / 60)),
    seconds: String(seconds % 60).padStart(2, "0"),
  };
}

export function parseTimerFields(minutesText: string, secondsText: string): TimerInputResult {
  const normalizedMinutes = normalizeDigits(minutesText);
  const normalizedSeconds = normalizeDigits(secondsText);

  const seconds = normalizedSeconds === "" ? 0 : Number(normalizedSeconds);
  if (
    (normalizedSeconds !== "" && !/^\d+$/.test(normalizedSeconds)) ||
    !Number.isSafeInteger(seconds) ||
    seconds < 0 ||
    seconds > 59
  ) {
    return { ok: false, error: "secondsRange" };
  }

  if (normalizedMinutes !== "" && !/^\d+$/.test(normalizedMinutes)) {
    return { ok: false, error: "minutesRange" };
  }
  const minutes = normalizedMinutes === "" ? 0 : Number(normalizedMinutes);

  if (normalizedMinutes === "" && normalizedSeconds === "") {
    return { ok: true, seconds: null };
  }
  if (minutes === 0 && seconds === 0) return { ok: false, error: "zero" };

  const total = minutes * 60 + seconds;
  if (!Number.isFinite(total) || total > MAX_TIMER_SECONDS) {
    return { ok: false, error: "tooLong" };
  }

  return { ok: true, seconds: total };
}
