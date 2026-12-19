export const SMART_PASTE_MAX_STEPS = 20;
export const SMART_PASTE_MAX_TITLE_LENGTH = 60;
const MAX_SECONDS = 86400;

export type SmartPasteStep = {
  line: number;
  title: string;
  seconds: number | null;
};

export type SmartPasteIssue =
  | { kind: "multipleTimers"; line: number; values: string[] }
  | { kind: "invalidTimer"; line: number; value: string }
  | { kind: "approximateTimer"; line: number; value: string }
  | { kind: "timerWithoutTitle"; line: number; value: string }
  | { kind: "titleTooLong"; line: number };

export type SmartPasteResult = {
  name?: string;
  steps: SmartPasteStep[];
  issues: SmartPasteIssue[];
};

type TimerCandidate = {
  start: number;
  end: number;
  raw: string;
  seconds: number | null;
  invalid: boolean;
  approximate: boolean;
};

const NUMBER = "(?:\\d+(?:\\.\\d+)?|\\.\\d+)";
const HOUR_UNIT = "(?:時間|hours?|hrs?|h)";
const MINUTE_UNIT = "(?:分|min(?:ute)?s?|m)";
const SECOND_UNIT = "(?:秒|sec(?:ond)?s?|s)";

const CANDIDATE_SOURCE = [
  `(?:${NUMBER}\\s*${HOUR_UNIT}(?:\\s*${NUMBER}\\s*${MINUTE_UNIT})?(?:\\s*${NUMBER}\\s*${SECOND_UNIT})?)`,
  `(?:${NUMBER}\\s*${MINUTE_UNIT}(?:\\s*${NUMBER}\\s*${SECOND_UNIT})?)`,
  `(?:${NUMBER}\\s*${SECOND_UNIT})`,
  `(?:${NUMBER}\\s*:\\s*${NUMBER}(?:\\s*:\\s*${NUMBER})?)`,
].join("|");

function normalizeForScan(line: string) {
  return line
    .replace(/[\uFF01-\uFF5E]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0xfee0))
    .replace(/\u3000/g, " ");
}

function isAsciiWord(char: string) {
  return /[A-Za-z0-9]/.test(char);
}

function parseSeconds(raw: string): number | null {
  const token = raw.replace(/\s+/g, "").toLowerCase();
  if (!token || token.includes(".")) return null;

  const colon = /^(\d+):(\d+)(?::(\d+))?$/.exec(token);
  if (colon) {
    const [, minutes, seconds, hours] = colon;
    if (hours !== undefined || seconds.length !== 2 || Number(seconds) >= 60) return null;
    return validTotal(Number(minutes) * 60 + Number(seconds));
  }

  const hour = new RegExp(
    `^(\\d+)${HOUR_UNIT}(?:(\\d+)${MINUTE_UNIT})?(?:(\\d+)${SECOND_UNIT})?$`,
  ).exec(token);
  if (hour) {
    const [, h, m = "0", s = "0"] = hour;
    if (Number(m) >= 60 || Number(s) >= 60) return null;
    return validTotal(Number(h) * 3600 + Number(m) * 60 + Number(s));
  }

  const minute = new RegExp(`^(\\d+)${MINUTE_UNIT}(?:(\\d+)${SECOND_UNIT})?$`).exec(token);
  if (minute) {
    const [, m, s = "0"] = minute;
    if (Number(s) >= 60) return null;
    return validTotal(Number(m) * 60 + Number(s));
  }

  const second = new RegExp(`^(\\d+)${SECOND_UNIT}$`).exec(token);
  if (second) return validTotal(Number(second[1]));

  return null;
}

function validTotal(seconds: number) {
  if (!Number.isSafeInteger(seconds) || seconds <= 0 || seconds > MAX_SECONDS) return null;
  return seconds;
}

function isApproximate(scan: string, start: number, end: number) {
  const before = scan.slice(0, start).toLowerCase();
  const after = scan.slice(end).toLowerCase();
  if (
    /(?:約|およそ|だいたい|おおよそ|about|around|roughly|approx(?:imately)?\.?|~|≈|±)\s*$/u.test(
      before,
    )
  )
    return true;
  if (/^\s*(?:くらい|ぐらい|ほど|程度|前後|程|ish\b)/u.test(after)) return true;
  if (/\d\s*[-~〜–—]\s*$/.test(before)) return true;
  if (/^\s*[-~〜–—]\s*\d/.test(after)) return true;
  return false;
}

function scanTimers(content: string) {
  const scan = normalizeForScan(content);
  const pattern = new RegExp(CANDIDATE_SOURCE, "gi");
  const candidates: TimerCandidate[] = [];
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(scan))) {
    const start = match.index;
    let end = start + match[0].length;
    if (start > 0 && isAsciiWord(scan[start - 1])) continue;
    const next = scan[end] ?? "";
    const decimalContinuation = next === "." && /\d/.test(scan[end + 1] ?? "");
    if (isAsciiWord(next) || decimalContinuation) {
      if (/[0-9]/.test(next) || decimalContinuation) {
        while (end < scan.length && /[A-Za-z0-9.]/.test(scan[end])) end++;
        const raw = content.slice(start, end).trim();
        candidates.push({
          start,
          end,
          raw,
          seconds: null,
          invalid: true,
          approximate: false,
        });
        pattern.lastIndex = end;
      }
      continue;
    }
    const raw = content.slice(start, end).trim();
    const normalized = scan.slice(start, end).trim();
    const approximate = isApproximate(scan, start, end);
    const seconds = parseSeconds(normalized);
    candidates.push({
      start,
      end,
      raw,
      seconds,
      invalid: seconds === null,
      approximate,
    });
  }
  return candidates;
}

function stripListMarker(text: string) {
  const marker = /^(?:[-*+•・‣◦]\s+|(?:\[\s*[xX]?\s*\]|☐|☑|✅)\s+|[0-9０-９]{1,3}[.)、．）]\s+)/;
  let result = text;
  for (let i = 0; i < 2; i++) result = result.replace(marker, "").trimStart();
  return result;
}

function cleanTitle(content: string, spans: Array<{ start: number; end: number }>) {
  if (spans.length === 0) return content.replace(/\s+/g, " ").trim();
  let result = content;
  for (const span of [...spans].sort((a, b) => b.start - a.start)) {
    result = result.slice(0, span.start) + " " + result.slice(span.end);
  }
  return result
    .replace(/\(\s*\)/g, "")
    .replace(/（\s*）/g, "")
    .replace(/\[\s*\]/g, "")
    .replace(/【\s*】/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[\s\-–—:：,、|/・~〜]+/u, "")
    .replace(/[\s\-–—:：,、|/・~〜.,。]+$/u, "")
    .trim();
}

export function parseSmartPaste(input: string): SmartPasteResult {
  const lines = input
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .split("\n");
  const steps: SmartPasteStep[] = [];
  const issues: SmartPasteIssue[] = [];
  let name: string | undefined;
  let seenContent = false;
  let lastStep: SmartPasteStep | undefined;

  for (let index = 0; index < lines.length; index++) {
    const lineNumber = index + 1;
    const trimmed = lines[index].trim();
    if (!trimmed) {
      lastStep = undefined;
      continue;
    }
    if (/^(?:-{3,}|\*{3,}|_{3,}|={3,})$/.test(trimmed)) continue;

    const heading = /^#{1,6}(?!#)\s*(.*?)(?:\s+#+)?\s*$/.exec(trimmed);
    let content = heading ? heading[1].trim() : trimmed;
    if (!content) {
      seenContent = true;
      lastStep = undefined;
      continue;
    }

    if (heading) {
      const headingTimers = scanTimers(content);
      if (!seenContent && headingTimers.length === 0) {
        if (content.length > SMART_PASTE_MAX_TITLE_LENGTH) {
          issues.push({ kind: "titleTooLong", line: lineNumber });
        } else {
          name = content;
        }
        seenContent = true;
        lastStep = undefined;
        continue;
      }
      if (headingTimers.length === 0) {
        seenContent = true;
        lastStep = undefined;
        continue;
      }
    }

    seenContent = true;
    content = stripListMarker(content);
    if (!content) {
      lastStep = undefined;
      continue;
    }

    const timers = scanTimers(content);
    if (timers.length > 1) {
      issues.push({
        kind: "multipleTimers",
        line: lineNumber,
        values: timers.map((timer) => timer.raw),
      });
      lastStep = undefined;
      continue;
    }

    if (timers.length === 1) {
      const timer = timers[0];
      if (timer.approximate) {
        issues.push({ kind: "approximateTimer", line: lineNumber, value: timer.raw });
        lastStep = undefined;
        continue;
      }
      if (timer.invalid || timer.seconds === null) {
        issues.push({ kind: "invalidTimer", line: lineNumber, value: timer.raw });
        lastStep = undefined;
        continue;
      }
      const title = cleanTitle(content, [timer]);
      if (!title) {
        if (lastStep && lastStep.seconds === null) {
          lastStep.seconds = timer.seconds;
        } else {
          issues.push({ kind: "timerWithoutTitle", line: lineNumber, value: timer.raw });
          lastStep = undefined;
        }
        continue;
      }
      if (title.length > SMART_PASTE_MAX_TITLE_LENGTH) {
        issues.push({ kind: "titleTooLong", line: lineNumber });
        lastStep = undefined;
        continue;
      }
      const step: SmartPasteStep = { line: lineNumber, title, seconds: timer.seconds };
      steps.push(step);
      lastStep = step;
      continue;
    }

    const title = cleanTitle(content, []);
    if (title.length > SMART_PASTE_MAX_TITLE_LENGTH) {
      issues.push({ kind: "titleTooLong", line: lineNumber });
      lastStep = undefined;
      continue;
    }
    const step: SmartPasteStep = { line: lineNumber, title, seconds: null };
    steps.push(step);
    lastStep = step;
  }

  return { ...(name ? { name } : {}), steps, issues };
}
