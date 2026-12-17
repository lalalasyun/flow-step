import { expect, it } from "vite-plus/test";
import { expireToast, showToast } from "./toast";

const message = "Saved on this device";

it("shows the first notification under its own id", () => {
  expect(showToast(null, message, 1)).toEqual({ id: 1, text: message });
});

it("keeps the notification already on screen when the same message repeats", () => {
  const first = { id: 1, text: message };
  expect(showToast(first, message, 2)).toBe(first);
});

it("replaces a different message", () => {
  expect(showToast({ id: 1, text: message }, "Something else", 2)).toEqual({
    id: 2,
    text: "Something else",
  });
});

it("clears only the notification that timed out", () => {
  const current = { id: 2, text: message };
  expect(expireToast(current, 1)).toBe(current);
  expect(expireToast(current, 2)).toBeNull();
  expect(expireToast(null, 2)).toBeNull();
});
